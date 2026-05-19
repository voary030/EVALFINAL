// services/stats/statsService.js
//
// Agrégations pour la page Statistiques :
//   - Montant total des ventes (HT)  : produits vendus aux clients
//   - Montant total des achats (HT)  : coût d'achat de TOUT le stock acquis
//                                      depuis le début (tous les produits,
//                                      pas seulement ceux vendus)
//   - Bénéfice par catégorie         : ventes − achats
//   - Tableau stock par catégorie    : Qté physique / réservé / disponible
//
// Règles métier (cahier des charges — data import modifié) :
//   États commande : « dans le panier » (cart) · « paiement effectué » (2)
//                     · « annulé » (6) · « livré » (5)
//   Vente comptabilisée  = commande en état 2 (paiement effectué) ou 5 (livré).
//   Annulé (6) / panier  = exclus du CA.
//   ACHATS (HT)          = Σ produits : prix_achat_HT (wholesale_price) ×
//                          quantité TOTALE entrée en stock depuis le début
//                          = somme des mouvements ps_stock_mvt sign=+1.
//                          (entrées : stock initial import + réappros BO)
//   Réservé (stock)      = quantités des commandes payées non livrées (état 2).
//   Disponible           = stock_available (vendable maintenant).
//   Physique             = disponible + réservé.

import { getXmlClient } from '../../api/xmlClient'
import { asArray, readText, readAttr, xmlToJson } from '../../utils/xml'
import { getCategories } from '../../api/categories'
import { fetchAllOrdersForBenefice, fetchOrderLinesBatch } from '../../api/benefice'

const SALE_STATES = new Set(['2', '5']) // paiement effectué, livré
const RESERVED_STATES = new Set(['2'])  // payé, pas encore livré → réservé
const EXCLUDED_STATES = new Set(['6', '8']) // annulé, erreur

const toNum = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

// productId → { categoryId, wholesale } (prix d'achat HT = wholesale_price).
async function fetchProducts() {
  const client = getXmlClient()
  const resp = await client.get(
    '/products?display=[id,id_category_default,wholesale_price]&limit=100000'
  )
  const json = xmlToJson(resp.data)
  const nodes = asArray(json?.prestashop?.products?.product)
  const map = new Map()
  for (const p of nodes) {
    const id = readText(p?.id) || readAttr(p, 'id')
    if (!id) continue
    map.set(String(id), {
      categoryId: String(readText(p?.id_category_default) || '0'),
      wholesale: toNum(readText(p?.wholesale_price)),
    })
  }
  return map
}

// Charge tous les stock_available :
//  - stockToProduct : id_stock_available → id_product (toutes les lignes)
//  - availByProduct : id_product → quantité vendable (ligne agrégée attr 0)
async function fetchStockAvailables() {
  const client = getXmlClient()
  const resp = await client.get(
    '/stock_availables?display=[id,id_product,id_product_attribute,quantity]&limit=100000'
  )
  const json = xmlToJson(resp.data)
  const nodes = asArray(json?.prestashop?.stock_availables?.stock_available)
  const stockToProduct = new Map()
  const availByProduct = new Map()
  for (const s of nodes) {
    const idStock = String(readText(s?.id) || readAttr(s, 'id') || '')
    const pid = String(readText(s?.id_product) || '0')
    const attr = String(readText(s?.id_product_attribute) || '0')
    if (idStock) stockToProduct.set(idStock, pid)
    if (attr === '0') {
      availByProduct.set(pid, (availByProduct.get(pid) || 0) + toNum(readText(s?.quantity)))
    }
  }
  return { stockToProduct, availByProduct }
}

// Σ des entrées physiques (ps_stock_mvt sign=+1) par id_stock — c.-à-d. tout
// ce qui a été ACHETÉ et entré en stock depuis le début (stock initial + réappro).
async function fetchIncomingByStock(signal) {
  const client = getXmlClient()
  const incoming = new Map() // id_stock → quantité cumulée entrée
  const PAGE = 1000
  let offset = 0
  while (true) {
    if (signal?.aborted) break
    const resp = await client.get(
      `/stock_movements?display=[id_stock,sign,physical_quantity]&limit=${offset},${PAGE}`
    )
    const json = xmlToJson(resp.data)
    const nodes = asArray(json?.prestashop?.stock_mvts?.stock_mvt)
    if (!nodes.length) break
    for (const m of nodes) {
      const sign = parseInt(readText(m?.sign) || '1', 10)
      if (sign !== 1) continue // seules les entrées comptent comme « achats »
      const idStock = String(readText(m?.id_stock) || readAttr(m?.id_stock, 'id') || '')
      if (!idStock) continue
      incoming.set(idStock, (incoming.get(idStock) || 0) + parseInt(readText(m?.physical_quantity) || '0', 10))
    }
    if (nodes.length < PAGE) break
    offset += PAGE
  }
  return incoming
}

/**
 * Charge toutes les données et calcule les agrégats par catégorie.
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function loadStatsByCategory(opts = {}) {
  const [orders, categories, products, { stockToProduct, availByProduct }, incomingByStock] =
    await Promise.all([
      fetchAllOrdersForBenefice({ signal: opts.signal }),
      getCategories(),
      fetchProducts(),
      fetchStockAvailables(),
      fetchIncomingByStock(opts.signal),
    ])

  const categoryName = new Map(categories.map((c) => [String(c.id), c.name || `Cat. ${c.id}`]))
  const catOf = (categoryId) => ({
    id: String(categoryId || '0'),
    name: categoryName.get(String(categoryId || '0')) || 'Sans catégorie',
  })
  const catOfProduct = (productId) =>
    catOf(products.get(String(productId))?.categoryId || '0')

  const agg = new Map() // catId → { name, sales, purchases, profit, reserved, available, physical, unitsSold, cogs, realProfit, forecastedSales }
  const ensure = (c) => {
    if (!agg.has(c.id)) {
      agg.set(c.id, {
        id: c.id, name: c.name,
        sales: 0, purchases: 0, profit: 0,
        reserved: 0, available: 0, physical: 0,
        unitsSold: 0, cogs: 0, realProfit: 0, forecastedSales: 0,
      })
    }
    return agg.get(c.id)
  }

  // ── VENTES (HT) : lignes des commandes vendues (états 2 & 5) ───────────────
  const relevant = orders.filter(
    (o) => o.orderId && !EXCLUDED_STATES.has(String(o.statusId))
  )
  const statusByOrder = new Map(relevant.map((o) => [String(o.orderId), String(o.statusId)]))
  const lines = await fetchOrderLinesBatch(
    relevant.map((o) => o.orderId),
    { signal: opts.signal }
  )
  for (const line of lines) {
    const status = statusByOrder.get(String(line.orderId)) || ''
    const row = ensure(catOfProduct(line.productId))
    const qty = toNum(line.quantity)
    const productInfo = products.get(String(line.productId))
    const unitCost = productInfo?.wholesale || 0
    
    if (SALE_STATES.has(status)) {
      row.sales += toNum(line.salePriceHt) * qty // prix HT par déclinaison
      row.unitsSold += qty // compteur d'unités vendues
      row.cogs += unitCost * qty // Coût d'achat réel des produits vendus
    }
    if (RESERVED_STATES.has(status)) {
      row.reserved += qty
    }
  }

  // ── ACHATS (HT) : TOUT le stock acquis depuis le début, tous produits ──────
  // quantité achetée(produit) = Σ entrées (sign=+1) sur ses id_stock.
  const acquiredByProduct = new Map()
  for (const [idStock, qty] of incomingByStock) {
    const pid = stockToProduct.get(idStock)
    if (!pid) continue
    acquiredByProduct.set(pid, (acquiredByProduct.get(pid) || 0) + qty)
  }
  for (const [pid, info] of products) {
    const acquired = acquiredByProduct.get(pid) || 0
    if (!acquired) continue
    ensure(catOf(info.categoryId)).purchases += info.wholesale * acquired
  }

  // ── Stock disponible / physique par catégorie ─────────────────────────────
  for (const [pid, avail] of availByProduct) {
    ensure(catOfProduct(pid)).available += avail
  }

  // ── Bénéfice = ventes − achats ; physique = disponible + réservé ──────────
  // ── Bénéfice Réel = ventes − COGS (coût des produits vendus) ──────────────────
  // ── CA Prévisionnel : prix moyen × stock physique total ───────────────────────
  for (const row of agg.values()) {
    row.profit = row.sales - row.purchases
    row.realProfit = row.sales - row.cogs // Bénéfice basé sur les produits vendus uniquement
    row.physical = row.available + row.reserved
    // Prix moyen HT = CA réalisé / Unités vendues
    const avgPriceHt = row.unitsSold > 0 ? row.sales / row.unitsSold : 0
    // CA Prévisionnel = Prix moyen × Stock physique total
    row.forecastedSales = avgPriceHt * row.physical
  }

  const rows = Array.from(agg.values()).sort((a, b) => b.sales - a.sales)
  const totals = rows.reduce(
    (t, r) => {
      t.sales += r.sales
      t.purchases += r.purchases
      t.profit += r.profit
      t.reserved += r.reserved
      t.available += r.available
      t.physical += r.physical
      t.unitsSold += r.unitsSold
      t.cogs += r.cogs
      t.realProfit += r.realProfit
      t.forecastedSales += r.forecastedSales
      return t
    },
    { sales: 0, purchases: 0, profit: 0, reserved: 0, available: 0, physical: 0, unitsSold: 0, cogs: 0, realProfit: 0, forecastedSales: 0 }
  )

  return { rows, totals, orderCount: relevant.length }
}
