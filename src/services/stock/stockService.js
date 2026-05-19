// services/stock/stockService.js
import { getStockAvailable, getAllStockAvailables } from '../../api/stock'
import { updateStockViaModule } from '../../api/stockModule'

export const MOVEMENT_TYPES = [
  { value: 'supply',     label: 'Approvisionnement' },
  { value: 'correction', label: 'Correction'        },
  { value: 'return',     label: 'Retour produit'    },
  { value: 'other',      label: 'Autre'             },
]

/**
 * Agrège les mouvements ps_stock_mvt par jour pour le graphique.
 *
 * Le niveau de stock affiché est PUREMENT basé sur les mouvements
 * (entrées + sorties « livré »), cumulé chronologiquement depuis 0.
 * Il ne dépend PAS de stock_available : « paiement accepté » décrémente
 * stock_available mais ne crée AUCUN mouvement → il ne doit donc pas
 * faire baisser le stock de cet historique. Seul « livré » compte.
 *
 * @param {Array} movements — items de getStockMovements()
 */
export function computeDailyStats(movements) {
  if (!movements.length) return []

  // Ordre chronologique ASC, cumul depuis 0 (aucune base stock_available)
  const asc = [...movements].sort((a, b) => (a.date_add || '').localeCompare(b.date_add || ''))
  let runningStock = 0

  // Grouper par jour
  const map = {}
  for (const m of asc) {
    const day = (m.date_add || '').slice(0, 10)
    if (!day) continue

    if (!map[day]) {
      map[day] = { day, entries: 0, exits: 0, stock_start: runningStock, stock_end: runningStock }
    }

    const delta = m.quantity_delta || 0
    if (delta > 0) {
      map[day].entries += delta
    } else {
      map[day].exits += Math.abs(delta)
    }
    runningStock       += delta
    map[day].stock_end  = runningStock
  }

  return Object.values(map).sort((a, b) => a.day.localeCompare(b.day))
}

/**
 * Ajoute ou retire du stock via l'API admin interne PS.
 * La mise à jour stock_available ET la création ps_stock_mvt sont gérées par PS.
 */
export async function addStock(params) {
  const {
    product,
    attributeId       = 0,
    delta,
    movementType      = 'supply',
    comment           = '',
    employeeId        = 0,
    employeeFirstname = '',
    employeeLastname  = '',
  } = params

  if (!delta || delta === 0) {
    throw new Error('La quantité doit être différente de zéro.')
  }

  // Lire le stock actuel pour validation
  const stockNode = await getStockAvailable(product.id, attributeId)
  if (!stockNode) {
    throw new Error(
      `Stock introuvable pour le produit ${product.id}` +
      (attributeId ? ` / déclinaison ${attributeId}` : '')
    )
  }

  const quantityBefore = stockNode.quantity
  const expectedAfter  = quantityBefore + delta

  if (expectedAfter < 0) {
    throw new Error(
      `Stock insuffisant : stock actuel = ${quantityBefore}, retrait demandé = ${Math.abs(delta)}.`
    )
  }

  // Mise a jour via WS REST -> stock_available mis a jour, mouvement non garanti sans ASM
  const result = await updateStockViaModule(product.id, attributeId, delta, {
    id:        employeeId,
    firstname: employeeFirstname,
    lastname:  employeeLastname,
  })

  const quantityAfter = result.new_quantity ?? expectedAfter

  return { quantityBefore, quantityAfter, delta }
}

export async function fetchStocksForProducts(productIds) {
  const results = {}
  await Promise.all(
    productIds.map(async (pid) => {
      const all = await getAllStockAvailables(pid)
      results[String(pid)] = all
    })
  )
  return results
}
