// api/stockModule.js
// Stock géré via le webservice NATIF PrestaShop (/api/stock_movements,
// /api/stock_availables). Aucune dépendance au module custom "stockapi"
// (supprimé). La table ps_stock_mvt est lue/écrite directement par le WS REST.
//
// Mapping clé : ps_stock_mvt.id_stock == ps_stock_available.id_stock_available
// sur cette installation (ASM désactivée). On résout donc produit/déclinaison
// → id_stock_available via getStockAvailable().

import { getXmlClient } from './xmlClient'
import { buildXML, readText, readAttr, asArray, xmlToJson } from '../utils/xml'
import {
  getStockAvailable,
  getAllStockAvailables,
  updateStockAvailable,
  getStockMovementReasons,
} from './stock'

// Employé par défaut associé aux mouvements (compte admin actif id 1).
// id_employee est requis par le WS StockMvt (validate isUnsignedId).
const DEFAULT_EMPLOYEE_ID = 1

// Motifs natifs : +1 = entrée (PS_STOCK_MVT_INC_REASON_DEFAULT = 1),
// -1 = sortie commande client (PS_STOCK_CUSTOMER_ORDER_REASON / DEC = 2).
const REASON_IN = 1
const REASON_OUT = 2

let reasonMapCache = null
const buildReasonMap = async () => {
  if (reasonMapCache) return reasonMapCache
  try {
    const reasons = await getStockMovementReasons()
    reasonMapCache = new Map(reasons.map((r) => [String(r.id), r.name || '']))
  } catch {
    reasonMapCache = new Map()
  }
  return reasonMapCache
}

const psNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ')

// Résout l'id_stock_available (== id_stock côté ps_stock_mvt) d'un produit/décl.
const resolveStockId = async (idProduct, idProductAttribute = 0) => {
  const node = await getStockAvailable(idProduct, idProductAttribute || 0)
  const id = node?.id ? String(node.id) : ''
  if (!id) {
    throw new Error(
      `StockAvailable introuvable (produit ${idProduct}, décl. ${idProductAttribute || 0})`
    )
  }
  return id
}

// --- POST natif d'un mouvement ps_stock_mvt ---------------------------------
// N'écrit QUE la ligne ps_stock_mvt. Ne touche PAS stock_available.
const postStockMovement = async ({
  idStock,
  sign,
  quantity,
  reasonId,
  idOrder = 0,
  employeeId = DEFAULT_EMPLOYEE_ID,
}) => {
  const physical = Math.abs(Number(quantity) || 0)
  if (!idStock || physical <= 0) {
    return null
  }

  const xml = buildXML({
    prestashop: {
      stock_movement: {
        id_employee: employeeId || DEFAULT_EMPLOYEE_ID,
        id_stock: idStock,
        id_stock_mvt_reason: reasonId || (sign < 0 ? REASON_OUT : REASON_IN),
        id_order: idOrder || 0,
        physical_quantity: physical,
        sign: sign < 0 ? -1 : 1,
        price_te: '0.000000',
        date_add: psNow(),
      },
    },
  })

  const client = getXmlClient()
  const resp = await client.post('/stock_movements', xml)
  const json = xmlToJson(resp.data)
  return readText(json?.prestashop?.stock_movement?.id) || readText(json?.prestashop?.stock_mvt?.id) || null
}

// --- GET — Historique des mouvements d'un produit / déclinaison --------------
/**
 * Lit les mouvements via le WS natif, filtrés par id_stock (fiable, pas le
 * bug SQL de filter[id_product]). Résout produit/décl. → id_stock_available.
 *
 * @param {object} params
 *   id_product            - obligatoire
 *   id_product_attribute  - optionnel (0 = produit simple)
 *   limit                 - max 500 (défaut 100)
 *   date_from / date_to   - YYYY-MM-DD (filtré côté client)
 *   product_name          - optionnel, pour l'affichage
 */
export async function getStockMovementsFromModule(params = {}) {
  if (!params.id_product) throw new Error('id_product est obligatoire')

  const limit = Math.max(1, Math.min(500, Number(params.limit || 100)))
  const attrId = params.id_product_attribute ? Number(params.id_product_attribute) : 0

  // id_stock concernés : la déclinaison demandée, sinon tous les
  // stock_available du produit (base + déclinaisons).
  let stockIds = []
  if (attrId) {
    stockIds = [await resolveStockId(params.id_product, attrId)]
  } else {
    const all = await getAllStockAvailables(params.id_product)
    stockIds = all.map((s) => String(s.id)).filter(Boolean)
    if (!stockIds.length) {
      stockIds = [await resolveStockId(params.id_product, 0)]
    }
  }
  const stockIdSet = new Set(stockIds.map(String))

  const reasonMap = await buildReasonMap()
  const client = getXmlClient()

  const FIELDS = [
    'id', 'id_stock', 'id_stock_mvt_reason', 'id_order',
    'id_employee', 'physical_quantity', 'sign', 'date_add',
  ].join(',')

  // filter[id_stock]=[a|b|c] → OR natif PrestaShop WS.
  const filterValue = stockIds.length > 1 ? `[${stockIds.join('|')}]` : stockIds[0]
  const url =
    `/stock_movements?display=[${FIELDS}]` +
    `&filter[id_stock]=${encodeURIComponent(filterValue)}` +
    `&sort=[id_DESC]&limit=${limit * 2}`

  const resp = await client.get(url)
  const json = xmlToJson(resp.data)
  const nodes = asArray(json?.prestashop?.stock_mvts?.stock_mvt)

  const from = params.date_from
    ? (params.date_from.includes(' ') ? params.date_from : `${params.date_from} 00:00:00`)
    : ''
  const to = params.date_to
    ? (params.date_to.includes(' ') ? params.date_to : `${params.date_to} 23:59:59`)
    : ''

  const movements = []
  for (const m of nodes) {
    const idStock = readText(m?.id_stock) || readAttr(m?.id_stock, 'id') || ''
    if (stockIdSet.size && !stockIdSet.has(String(idStock))) continue

    const date = readText(m?.date_add) || ''
    if (from && date && date < from) continue
    if (to && date && date > to) continue

    const sign = parseInt(readText(m?.sign) || '1', 10)
    const physQty = parseInt(readText(m?.physical_quantity) || '0', 10)
    const reasonId = readText(m?.id_stock_mvt_reason) || ''

    movements.push({
      id: readText(m?.id) || readAttr(m, 'id') || '0',
      id_product: String(params.id_product),
      id_product_attribute: String(attrId || 0),
      product_name: params.product_name || '',
      reference: '',
      physical_quantity: physQty,
      sign,
      quantity_delta: sign * physQty,
      reason: reasonMap.get(String(reasonId)) || '',
      id_order: readText(m?.id_order) || '0',
      id_employee: readText(m?.id_employee) || '0',
      employee_firstname: '',
      employee_lastname: '',
      date_add: date,
    })
  }

  movements.sort((a, b) => (b.date_add || '').localeCompare(a.date_add || ''))
  const sliced = movements.slice(0, limit)
  return { movements: sliced, total: sliced.length }
}

// --- POST — Sortie de stock liée à une commande -----------------------------
/**
 * Enregistre UNIQUEMENT le mouvement ps_stock_mvt (sign=-1, id_order lié).
 *
 * IMPORTANT : PrestaShop décrémente DÉJÀ stock_available à la création de la
 * commande (OrderDetail::updateProductQuantityInStock), mais n'écrit le
 * ps_stock_mvt que si l'état a shipped=1. On ne fait donc QUE créer le
 * mouvement manquant — surtout PAS de seconde décrémentation (double comptage).
 *
 * @param {string|number} orderId
 * @param {Array<{productId, combinationId, quantity}>} items
 */
export async function recordOrderStockOut(orderId, items) {
  if (!orderId || !items?.length) return { success: false, movementsCreated: 0 }

  let created = 0
  for (const it of items) {
    const qty = Number(it?.quantity) || 0
    if (!it?.productId || qty <= 0) continue
    try {
      const idStock = await resolveStockId(it.productId, it.combinationId || 0)
      const id = await postStockMovement({
        idStock,
        sign: -1,
        quantity: qty,
        reasonId: REASON_OUT,
        idOrder: orderId,
      })
      if (id) created++
    } catch (err) {
      console.warn('[recordOrderStockOut] mouvement non créé:', err?.message || err)
    }
  }

  return { success: created > 0, movementsCreated: created }
}

// --- POST — Mise à jour manuelle du stock (entrée/sortie) -------------------
/**
 * Ajuste stock_available (PUT WS natif) ET enregistre le mouvement ps_stock_mvt
 * correspondant. Utilisé par le stock initial de l'import et l'ajout de stock BO.
 * Aucune commande n'est impliquée : c'est ici qu'on doit toucher stock_available.
 *
 * @param {number|string} idProduct
 * @param {number|string} idProductAttribute  0 = produit simple
 * @param {number}        delta               >0 entrée, <0 sortie
 * @param {object}        employee             { id }
 */
export async function updateStockViaModule(idProduct, idProductAttribute, delta, employee = {}) {
  const d = Number(delta) || 0
  const stockNode = await getStockAvailable(idProduct, idProductAttribute || 0)
  if (!stockNode || !stockNode.id) {
    throw new Error('StockAvailable introuvable')
  }

  const oldQuantity = Number(stockNode.quantity || 0)
  const newQuantity = oldQuantity + d

  if (d !== 0) {
    await updateStockAvailable(stockNode, newQuantity)
    try {
      await postStockMovement({
        idStock: stockNode.id,
        sign: d < 0 ? -1 : 1,
        quantity: Math.abs(d),
        reasonId: d < 0 ? REASON_OUT : REASON_IN,
        employeeId: employee?.id || DEFAULT_EMPLOYEE_ID,
      })
    } catch (err) {
      console.warn('[updateStockViaModule] mouvement non créé:', err?.message || err)
    }
  }

  return {
    success: true,
    old_quantity: oldQuantity,
    new_quantity: newQuantity,
    delta: d,
    movement_created: d !== 0,
  }
}

// --- Purge des mouvements (réinitialisation) --------------------------------
/**
 * Supprime tous les mouvements via le WS natif (DELETE en lot supporté :
 * /stock_movements/?id=[a,b,...]). Conservé pour compat ; la réinitialisation
 * principale passe par importResetService (listResourceIds + deleteResourceItem).
 */
export async function clearAllStockMovements() {
  const client = getXmlClient()
  const resp = await client.get('/stock_movements?display=[id]&limit=100000')
  const json = xmlToJson(resp.data)
  const ids = asArray(json?.prestashop?.stock_mvts?.stock_mvt)
    .map((m) => readText(m?.id) || readAttr(m, 'id'))
    .filter(Boolean)

  const totalBefore = ids.length
  let deleted = 0
  const CHUNK = 50
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK)
    try {
      await client.delete(`/stock_movements/?id=[${slice.join(',')}]`)
      deleted += slice.length
    } catch (err) {
      console.warn('[clearAllStockMovements] suppression lot échouée:', err?.message || err)
    }
  }

  return {
    success: deleted === totalBefore,
    deleted,
    total_before: totalBefore,
    total_after: totalBefore - deleted,
  }
}
