// services/benefice/beneficeService.js
//
// Orchestration haut niveau : combine la couche API (fetch) avec le calculator (calculs purs).
// Expose une interface simple à la vue / store : "donne-moi le bénéfice du jour", "donne-moi le total".

import {
  fetchAllOrdersForBenefice,
  fetchOrdersByDateForBenefice,
  fetchOrderLinesBatch,
} from '../../api/benefice'
import {
  computeTotalBenefice,
  computeDailyBenefice,
  computeLineBenefice,
  groupBeneficeByDay,
  runStrategy,
  registerStrategy,
  listStrategies,
} from './beneficeCalculator'

const pad2 = (value) => String(value).padStart(2, '0')

export const getTodayDate = () => {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

/**
 * Charge toutes les lignes (orders → order_rows enrichies) d'une date donnée
 * et calcule le bénéfice journalier.
 *
 * @param {string} date YYYY-MM-DD
 * @param {object} [opts]
 * @param {AbortSignal} [opts.signal]
 * @returns {Promise<{ date: string, benefice: number, lines: object[], orderCount: number }>}
 */
export async function loadDailyBenefice(date, opts = {}) {
  const target = String(date || '').trim() || getTodayDate()
  const orders = await fetchOrdersByDateForBenefice(target, { signal: opts.signal })

  if (!orders.length) {
    return { date: target, benefice: 0, lines: [], orderCount: 0 }
  }

  const orderIds = orders.map((o) => o.orderId).filter(Boolean)
  const lines = await fetchOrderLinesBatch(orderIds, { signal: opts.signal })

  const orderDateById = new Map(orders.map((o) => [String(o.orderId), o.dateAdd]))
  const enriched = lines.map((line) => ({
    ...line,
    dateAdd: orderDateById.get(String(line.orderId)) || '',
  }))

  return {
    date: target,
    benefice: computeDailyBenefice(enriched, target),
    lines: enriched,
    orderCount: orders.length,
  }
}

/**
 * Charge l'ensemble des commandes et calcule le bénéfice total cumulé.
 *
 * @param {object} [opts]
 * @param {AbortSignal} [opts.signal]
 * @returns {Promise<{ benefice: number, lines: object[], orderCount: number, byDay: Record<string, number> }>}
 */
export async function loadTotalBenefice(opts = {}) {
  const orders = await fetchAllOrdersForBenefice({ signal: opts.signal })

  if (!orders.length) {
    return { benefice: 0, lines: [], orderCount: 0, byDay: {} }
  }

  const orderIds = orders.map((o) => o.orderId).filter(Boolean)
  const lines = await fetchOrderLinesBatch(orderIds, { signal: opts.signal })

  const orderDateById = new Map(orders.map((o) => [String(o.orderId), o.dateAdd]))
  const enriched = lines.map((line) => ({
    ...line,
    dateAdd: orderDateById.get(String(line.orderId)) || '',
  }))

  return {
    benefice: computeTotalBenefice(enriched),
    lines: enriched,
    orderCount: orders.length,
    byDay: groupBeneficeByDay(enriched),
  }
}

/**
 * Helper : applique une stratégie nommée sur les lignes enrichies déjà chargées.
 * Utilisé par les vues pour pivoter (daily / total / byDay / extensions futures).
 *
 * @param {string} strategy
 * @param {object[]} lines
 * @param {object} [options]
 */
export function applyStrategy(strategy, lines, options) {
  return runStrategy(strategy, lines, options)
}

// Re-export pour étendre depuis l'extérieur (consommateur peut enregistrer ses
// propres stratégies sans importer le calculator directement).
export { registerStrategy, listStrategies, computeLineBenefice }
