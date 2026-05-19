// api/stock.js
import { getXmlClient } from './xmlClient'
import { searchProducts } from './products'
import { xmlToJson, buildXML, readText, readAttr, asArray } from '../utils/xml'

// ─── Helpers internes ──────────────────────────────────────────────────────────

const getStockId = (node) => readText(node?.id) || readAttr(node, 'id')

function parseStockAvailableNode(node) {
  return {
    id:                   getStockId(node),
    id_product:           readText(node?.id_product)           || '0',
    id_product_attribute: readText(node?.id_product_attribute) || '0',
    id_shop:              readText(node?.id_shop)              || '1',
    id_shop_group:        readText(node?.id_shop_group)        || '0',
    depends_on_stock:     readText(node?.depends_on_stock)     || '0',
    out_of_stock:         readText(node?.out_of_stock)         || '2',
    quantity:             parseInt(readText(node?.quantity)    || '0', 10),
  }
}

// ─── Produits ─────────────────────────────────────────────────────────────────

/**
 * Recherche des produits par nom, référence ou ID (délègue à api/products.searchProducts).
 */
export async function searchProductsForStock(query, options = {}) {
  const result = await searchProducts(query, options)
  return result.items
}

/**
 * Récupère les déclinaisons d'un produit avec leur référence et valeurs d'options.
 */
export async function getProductCombinations(productId) {
  const client = getXmlClient()
  try {
    const resp = await client.get(
      `/combinations?display=[id,id_product,reference]&filter[id_product]=${productId}`
    )
    const json  = xmlToJson(resp.data)
    const nodes = asArray(json?.prestashop?.combinations?.combination)

    return nodes.map((c) => ({
      id:        readText(c?.id) || readAttr(c, 'id'),
      reference: readText(c?.reference) || '',
    })).filter((c) => c.id)
  } catch {
    // Produit sans déclinaisons ou endpoint inaccessible → liste vide
    return []
  }
}

// ─── Stock disponible ──────────────────────────────────────────────────────────

/**
 * Récupère l'entrée stock_available pour un produit (+ déclinaison optionnelle).
 * Retourne null si introuvable.
 */
export async function getStockAvailable(productId, attributeId = 0) {
  const client = getXmlClient()
  const attrFilter = attributeId
    ? `&filter[id_product_attribute]=${attributeId}`
    : '&filter[id_product_attribute]=0'

  const resp = await client.get(
    `/stock_availables?display=full&filter[id_product]=${productId}${attrFilter}`
  )
  const json   = xmlToJson(resp.data)
  const stocks = json?.prestashop?.stock_availables?.stock_available

  if (!stocks) return null

  const node = Array.isArray(stocks) ? stocks[0] : stocks
  return parseStockAvailableNode(node)
}

/**
 * Récupère tous les stock_availables d'un produit (1 par déclinaison + 1 global).
 */
export async function getAllStockAvailables(productId) {
  const client = getXmlClient()
  const resp = await client.get(
    `/stock_availables?display=full&filter[id_product]=${productId}`
  )
  const json   = xmlToJson(resp.data)
  const stocks = asArray(json?.prestashop?.stock_availables?.stock_available)
  return stocks.map(parseStockAvailableNode)
}

/**
 * Met à jour la quantité d'un stock_available existant.
 * stockNode = objet retourné par getStockAvailable()
 */
export async function updateStockAvailable(stockNode, newQuantity) {
  const client = getXmlClient()

  const xml = buildXML({
    prestashop: {
      stock_available: {
        id:                   stockNode.id,
        id_product:           stockNode.id_product,
        id_product_attribute: stockNode.id_product_attribute,
        id_shop:              stockNode.id_shop,
        id_shop_group:        stockNode.id_shop_group,
        depends_on_stock:     stockNode.depends_on_stock,
        out_of_stock:         stockNode.out_of_stock,
        quantity:             newQuantity,
      },
    },
  })

  await client.put(`/stock_availables/${stockNode.id}`, xml)
}

// ─── Mouvements de stock ──────────────────────────────────────────────────────

/**
 * Récupère les motifs de mouvements natifs PrestaShop.
 */
export async function getStockMovementReasons() {
  const client = getXmlClient()
  const resp   = await client.get('/stock_movement_reasons?display=full')
  const json   = xmlToJson(resp.data)
  const nodes  = asArray(json?.prestashop?.stock_movement_reasons?.stock_movement_reason)

  return nodes.map((r) => {
    const langs = asArray(r?.name?.language)
    const nameNode = langs.find((l) => readText(l)) || langs[0] || ''
    return {
      id:   readText(r?.id) || readAttr(r, 'id'),
      name: readText(nameNode),
      sign: readText(r?.sign) || '1',
    }
  }).filter((r) => r.id)
}

/**
 * Tente d'enregistrer un mouvement dans ps_stock_mvt via /api/stock_movements.
 *
 * LIMITATION ARCHITECTURALE PRESTASHOP :
 * stock_movements WS exige un id_stock valide (référence ps_stock).
 * La table ps_stock n'est peuplée que si l'ASM est activée.
 * Avec ASM désactivée, cette table est vide → le POST échoue systématiquement.
 * L'historique des mouvements est donc géré localement (localStorage) par le service.
 *
 * @returns {string|null} id du mouvement ou null si échec (attendu sans ASM)
 */
export async function recordStockMovement(data) {
  const client = getXmlClient()

  const xml = buildXML({
    prestashop: {
      stock_movement: {
        id_stock:            data.id_stock            || 0,
        id_stock_mvt_reason: data.id_stock_mvt_reason || 1,
        id_employee:         data.id_employee         || 0,
        employee_firstname:  data.employee_firstname  || '',
        employee_lastname:   data.employee_lastname   || '',
        physical_quantity:   Math.abs(data.physical_quantity || 0),
        date_add:            data.date_add            || new Date().toISOString().slice(0, 19).replace('T', ' '),
        sign:                data.sign === -1 ? -1 : 1,
        price_te:            '0.000000',
        last_wa:             '0.000000',
        current_wa:          '0.000000',
      },
    },
  })

  try {
    const resp = await client.post('/stock_movements', xml)
    const json = xmlToJson(resp.data)
    return readText(json?.prestashop?.stock_movement?.id) || null
  } catch (err) {
    // Échec attendu avec ASM désactivée (id_stock invalide côté PS).
    // L'historique est conservé dans le localStorage via stockService.
    console.debug('[stock_movements] POST ignoré (ASM désactivée) :', err?.response?.status)
    return null
  }
}

/**
 * Lit les mouvements de stock depuis /api/stock_movements.
 * Le schéma WS expose id_product, id_product_attribute, product_name, reference —
 * filtrage par produit pleinement supporté sans ASM.
 *
 * @param {object} filters  — id_product, id_product_attribute, id_stock_mvt_reason, date_from, date_to
 * @param {number} page
 * @param {number} limit
 */
/**
 * Charge un batch de mouvements depuis /api/stock_movements.
 *
 * CONTRAINTES WS CONFIRMÉES :
 *  - filter[id_product] → 500 SQL (champ JOIN sans alias de table, bug PS)
 *  - sort / filter sur date_add → error 38 (champ non supporté)
 *  - display=full + filtre → 500 (JOIN i18n)
 * SOLUTION : display explicite, aucun filtre WS, tri et filtre côté client.
 *
 * @param {number} offset  début de la fenêtre
 * @param {number} limit   nombre d'entrées à récupérer
 */
export async function fetchStockMovementsBatch(offset = 0, limit = 500) {
  const client = getXmlClient()

  const FIELDS = [
    'id', 'id_product', 'id_product_attribute', 'id_employee',
    'id_stock_mvt_reason', 'physical_quantity', 'sign', 'date_add',
    'reference', 'ean13',
  ].join(',')

  const url = `/stock_movements?display=[${FIELDS}]&limit=${encodeURIComponent(`${offset},${limit}`)}`

  const resp  = await client.get(url)
  const json  = xmlToJson(resp.data)
  const nodes = asArray(json?.prestashop?.stock_movements?.stock_movement)

  return nodes.map((m) => {
    const sign    = parseInt(readText(m?.sign)              || '1', 10)
    const physQty = parseInt(readText(m?.physical_quantity) || '0', 10)
    return {
      id:                   readText(m?.id)                   || readAttr(m, 'id'),
      id_product:           readText(m?.id_product)           || '0',
      id_product_attribute: readText(m?.id_product_attribute) || '0',
      id_stock_mvt_reason:  readText(m?.id_stock_mvt_reason)  || '0',
      id_employee:          readText(m?.id_employee)          || '0',
      reference:            readText(m?.reference)            || '',
      ean13:                readText(m?.ean13)                 || '',
      physical_quantity:    physQty,
      sign,
      quantity_delta:       sign * physQty,
      date_add:             readText(m?.date_add)             || '',
    }
  })
}
