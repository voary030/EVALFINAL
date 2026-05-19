// services/benefice/beneficeCalculator.js
//
// Logique pure de calcul de bénéfice — testable sans I/O.
// Architecture extensible : système de stratégies enregistrables (`registerStrategy`).
//
// Une stratégie = fonction (lines, options) → résultat agrégé.
// Stratégies natives : 'daily', 'total'. Toute nouvelle dimension (mensuel,
// par catégorie, par produit…) s'ajoute via registerStrategy sans toucher
// au cœur du module.

/**
 * @typedef {Object} BeneficeLine
 * @property {string} orderId
 * @property {string} [orderReference]
 * @property {string|number} productId
 * @property {string} [productName]
 * @property {number} quantity
 * @property {number} salePriceHt        Prix de vente HT au moment de la commande.
 * @property {number} wholesalePriceHt   Prix d'achat HT du produit.
 * @property {string} [dateAdd]          Date de la commande (YYYY-MM-DD HH:MM:SS).
 */

const pad2 = (value) => String(value).padStart(2, '0')

const toDateKey = (dateString) => {
  const text = String(dateString || '').trim()
  if (!text) return ''
  // YYYY-MM-DD ou YYYY-MM-DD HH:MM:SS
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return `${match[1]}-${match[2]}-${match[3]}`
  // DD/MM/YYYY
  const dmy = text.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`
  return ''
}

// ─── Calcul ligne unitaire ────────────────────────────────────────────────────

/**
 * Bénéfice d'une ligne de commande : (prix vente − prix achat) × quantité.
 * @param {BeneficeLine} line
 * @returns {number}
 */
export function computeLineBenefice(line) {
  if (!line) return 0
  const qty = Number(line.quantity || 0)
  const sale = Number(line.salePriceHt || 0)
  const wholesale = Number(line.wholesalePriceHt || 0)
  return (sale - wholesale) * qty
}

/**
 * Bénéfice total à partir d'un ensemble de lignes.
 * @param {BeneficeLine[]} lines
 * @returns {number}
 */
export function computeTotalBenefice(lines) {
  if (!Array.isArray(lines)) return 0
  return lines.reduce((sum, line) => sum + computeLineBenefice(line), 0)
}

/**
 * Bénéfice journalier — somme du bénéfice de toutes les lignes d'une date donnée.
 * @param {BeneficeLine[]} lines
 * @param {string} date    YYYY-MM-DD
 * @returns {number}
 */
export function computeDailyBenefice(lines, date) {
  const target = toDateKey(date)
  if (!target || !Array.isArray(lines)) return 0
  return lines
    .filter((line) => toDateKey(line.dateAdd) === target)
    .reduce((sum, line) => sum + computeLineBenefice(line), 0)
}

/**
 * Regroupe le bénéfice par jour : { 'YYYY-MM-DD': benefice }.
 * @param {BeneficeLine[]} lines
 * @returns {Record<string, number>}
 */
export function groupBeneficeByDay(lines) {
  const map = {}
  if (!Array.isArray(lines)) return map
  for (const line of lines) {
    const key = toDateKey(line.dateAdd)
    if (!key) continue
    map[key] = (map[key] || 0) + computeLineBenefice(line)
  }
  return map
}

// ─── Système de stratégies extensible ─────────────────────────────────────────

const strategies = new Map()

/**
 * Enregistre une stratégie de calcul nommée.
 * @param {string} name
 * @param {(lines: BeneficeLine[], options?: object) => any} fn
 */
export function registerStrategy(name, fn) {
  if (!name || typeof fn !== 'function') {
    throw new Error('registerStrategy: name (string) et fn (function) requis')
  }
  strategies.set(name, fn)
}

/**
 * Exécute une stratégie enregistrée.
 * @param {string} name
 * @param {BeneficeLine[]} lines
 * @param {object} [options]
 */
export function runStrategy(name, lines, options = {}) {
  const fn = strategies.get(name)
  if (!fn) {
    throw new Error(`runStrategy: stratégie inconnue "${name}". Disponibles: ${listStrategies().join(', ')}`)
  }
  return fn(lines, options)
}

/**
 * Liste les stratégies actuellement enregistrées.
 * @returns {string[]}
 */
export function listStrategies() {
  return Array.from(strategies.keys())
}

// ─── Stratégies natives ───────────────────────────────────────────────────────

registerStrategy('total', (lines) => computeTotalBenefice(lines))
registerStrategy('daily', (lines, { date }) => computeDailyBenefice(lines, date))
registerStrategy('byDay', (lines) => groupBeneficeByDay(lines))
