<script setup>
import { computed, onMounted, ref } from 'vue'
import { getCategories } from '../api/categories'
import { getOrderRows, getOrders, getOrdersByDateRangePage } from '../api/orders'
import { getFrontProductById } from '../services/frontoffice/products'
import { computePriceTtc, getTaxRateForGroup } from '../services/frontoffice/taxService'

const pad2 = (value) => String(value).padStart(2, '0')

const getTodayDate = () => {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

const parseAmount = (value) => {
  const normalized = String(value ?? '').replace(',', '.')
  const num = Number(normalized)
  return Number.isFinite(num) ? num : 0
}

// État PrestaShop « Annulé » = 6 (cf. mapping spec dans api/orders.js).
// Une commande annulée n'est plus une commande valide : on l'exclut
// du nombre de commandes et des montants (par jour, total général, détail).
const CANCELLED_STATE_ID = '6'

const isCancelledOrder = (order) =>
  String(order?.statusId ?? '').trim() === CANCELLED_STATE_ID

const formatCurrency = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '0,00 €'
  return amount.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
}

const summarizeOrders = (orders) => {
  const list = (Array.isArray(orders) ? orders : []).filter(
    (order) => !isCancelledOrder(order)
  )
  return list.reduce(
    (acc, order) => {
      acc.count += 1
      acc.total += parseAmount(order?.total)
      return acc
    },
    { count: 0, total: 0 }
  )
}

const dailyDate = ref(getTodayDate())
const dailyStats = ref({ count: 0, total: 0 })
const totalStats = ref({ count: 0, total: 0 })
const dailyLoading = ref(false)
const totalLoading = ref(false)
const dailyError = ref('')
const totalError = ref('')
const dailyDetailRows = ref([])
const dailyDetailLoading = ref(false)
const dailyDetailError = ref('')
const categories = ref([])

const categoryMap = computed(() => {
  const map = new Map()
  categories.value.forEach((category) => {
    const id = String(category.id || '').trim()
    if (id) {
      map.set(id, category.name || `Categorie #${id}`)
    }
  })
  return map
})

const getCategoryName = (categoryId) => {
  const key = String(categoryId || '').trim()
  if (!key) {
    return '-'
  }
  return categoryMap.value.get(key) || `Categorie #${key}`
}

const fetchSummary = async (fetchPage) => {
  const batchSize = 200
  let offset = 0
  let summary = { count: 0, total: 0 }

  while (true) {
    const result = (await fetchPage({ limit: batchSize, offset })) || {}
    const items = Array.isArray(result.items) ? result.items : []
    const partial = summarizeOrders(items)
    summary = {
      count: summary.count + partial.count,
      total: summary.total + partial.total,
    }

    if (result.shouldStop || items.length < batchSize) {
      break
    }

    offset += batchSize
  }

  return summary
}

const loadDailyStats = async () => {
  if (!dailyDate.value) {
    dailyStats.value = { count: 0, total: 0 }
    return
  }

  dailyLoading.value = true
  dailyError.value = ''

  try {
    dailyStats.value = await fetchSummary(({ limit, offset }) =>
      getOrdersByDateRangePage(dailyDate.value, { limit, offset })
    )
  } catch (err) {
    dailyError.value = err instanceof Error ? err.message : String(err)
    dailyStats.value = { count: 0, total: 0 }
  } finally {
    dailyLoading.value = false
  }
}

const loadTotalStats = async () => {
  totalLoading.value = true
  totalError.value = ''

  try {
    totalStats.value = await fetchSummary(async ({ limit, offset }) => {
      const items = await getOrders({ limit, offset })
      return { items, shouldStop: items.length < limit }
    })
  } catch (err) {
    totalError.value = err instanceof Error ? err.message : String(err)
    totalStats.value = { count: 0, total: 0 }
  } finally {
    totalLoading.value = false
  }
}

const fetchOrdersForDate = async () => {
  const batchSize = 120
  let offset = 0
  let orders = []

  while (true) {
    const result = await getOrdersByDateRangePage(dailyDate.value, { limit: batchSize, offset })
    const items = (Array.isArray(result.items) ? result.items : []).filter(
      (order) => !isCancelledOrder(order)
    )
    orders = orders.concat(items)

    if (result.shouldStop || items.length < batchSize) {
      break
    }
    offset += batchSize
  }

  return orders
}

const loadDailyDetails = async () => {
  if (!dailyDate.value) {
    dailyDetailRows.value = []
    return
  }

  dailyDetailLoading.value = true
  dailyDetailError.value = ''

  try {
    const orders = await fetchOrdersForDate()
    const productCache = new Map()
    const taxCache = new Map()

    const getProduct = async (productId) => {
      const key = String(productId || '').trim()
      if (!key) return null
      if (productCache.has(key)) return productCache.get(key)
      const product = await getFrontProductById(key)
      productCache.set(key, product || null)
      return product
    }

    const getTaxRate = async (taxRulesGroupId) => {
      const key = String(taxRulesGroupId || '').trim()
      if (!key) return 0
      if (taxCache.has(key)) return taxCache.get(key)
      const rate = await getTaxRateForGroup(key)
      taxCache.set(key, rate)
      return rate
    }

    const rows = []

    for (const order of orders) {
      const orderId = order?.id
      if (!orderId) {
        continue
      }
      const orderRows = await getOrderRows(orderId)

      for (const row of orderRows) {
        const product = await getProduct(row.productId)
        const taxRate = await getTaxRate(product?.taxRulesGroupId)
        const unitPriceHt = parseAmount(row.productPrice)
        const unitPriceTtc = computePriceTtc(unitPriceHt, taxRate)
        const quantity = Number(row.quantity || 0)

        rows.push({
          orderId: orderId,
          orderReference: row.orderReference || order.reference || '',
          productId: row.productId,
          productName: row.productName || product?.name || '',
          categoryId: product?.categoryId || '',
          quantity,
          unitPriceTtc,
          lineTotalTtc: Number((unitPriceTtc * quantity).toFixed(2)),
        })
      }
    }

    dailyDetailRows.value = rows
  } catch (err) {
    dailyDetailError.value = err instanceof Error ? err.message : String(err)
    dailyDetailRows.value = []
  } finally {
    dailyDetailLoading.value = false
  }
}

const detailSummary = computed(() => {
  const total = dailyDetailRows.value.reduce((sum, row) => sum + row.lineTotalTtc, 0)
  return {
    count: dailyDetailRows.value.length,
    total,
  }
})

const refreshAll = () => {
  loadDailyStats()
  loadDailyDetails()
  loadTotalStats()
}

const setToday = () => {
  dailyDate.value = getTodayDate()
  loadDailyStats()
  loadDailyDetails()
}

const handleDailyDateChange = () => {
  loadDailyStats()
  loadDailyDetails()
}

const loadCategories = async () => {
  try {
    categories.value = await getCategories()
  } catch {
    categories.value = []
  }
}

onMounted(() => {
  loadDailyStats()
  loadDailyDetails()
  loadTotalStats()
  loadCategories()
})
</script>

<template>
  <div class="dashboard animate-fade-in">
    <!-- Compact Header -->
    <header class="dashboard-header">
      <div class="header-content">
        <div class="header-badge">Overview</div>
        <h1>Statistiques de ventes</h1>
        <p class="header-desc">Analyse en temps réel de votre boutique PrestaShop.</p>
      </div>
      <div class="header-actions">
        <div class="date-selector">
          <input
            class="filter-date"
            type="date"
            v-model="dailyDate"
            @change="handleDailyDateChange"
            :disabled="dailyLoading"
          />
          <button class="btn btn--today" type="button" @click="setToday" :disabled="dailyLoading">
            Auj.
          </button>
        </div>
        <button class="btn btn--refresh" type="button" @click="refreshAll" :disabled="dailyLoading || totalLoading">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" :class="{ 'spin': dailyLoading || totalLoading }">
            <path d="M14 8a6 6 0 11-1.2-3.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M10 4.5h3v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span v-if="!dailyLoading && !totalLoading">Actualiser</span>
          <span v-else>...</span>
        </button>
      </div>
    </header>

    <!-- 4-Card Quick Glance Row -->
    <div class="stats-overview">
      <div class="stat-card animate-fade-in-up" style="animation-delay: 50ms;">
        <div class="stat-icon-wrapper daily">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">Commandes / Jour</span>
          <div v-if="dailyLoading" class="skeleton stat-loading"></div>
          <span v-else class="stat-main-value">{{ dailyStats.count }}</span>
        </div>
      </div>

      <div class="stat-card animate-fade-in-up" style="animation-delay: 100ms;">
        <div class="stat-icon-wrapper daily-total">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">Chiffre d'Affaires / Jour</span>
          <div v-if="dailyLoading" class="skeleton stat-loading wide"></div>
          <span v-else class="stat-main-value">{{ formatCurrency(dailyStats.total) }}</span>
        </div>
      </div>

      <div class="stat-card animate-fade-in-up" style="animation-delay: 150ms;">
        <div class="stat-icon-wrapper total">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">Total Commandes</span>
          <div v-if="totalLoading" class="skeleton stat-loading"></div>
          <span v-else class="stat-main-value">{{ totalStats.count }}</span>
        </div>
      </div>

      <div class="stat-card animate-fade-in-up" style="animation-delay: 200ms;">
        <div class="stat-icon-wrapper total-all">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">CA Total Historique</span>
          <div v-if="totalLoading" class="skeleton stat-loading wide"></div>
          <span v-else class="stat-main-value">{{ formatCurrency(totalStats.total) }}</span>
        </div>
      </div>
    </div>

    <!-- Data Exploration Area -->
    <div class="main-exploration animate-fade-in-up" style="animation-delay: 300ms;">
      <section class="explorer-card">
        <header class="explorer-header">
          <div class="explorer-title">
            <div class="title-with-count">
              <h3>Détails des ventes</h3>
              <span class="count-badge" v-if="!dailyDetailLoading">{{ detailSummary.count }}</span>
            </div>
            <p v-if="dailyDate" class="subtitle">Analyse du {{ new Date(dailyDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) }}</p>
          </div>
          <div class="explorer-summary" v-if="!dailyDetailLoading && dailyDetailRows.length">
            <span class="total-label">Volume TTC:</span>
            <span class="total-value">{{ formatCurrency(detailSummary.total) }}</span>
          </div>
        </header>

        <div class="explorer-body">
          <p v-if="dailyDetailError" class="inline-error">{{ dailyDetailError }}</p>

          <div v-if="dailyDetailLoading" class="detail-skeleton">
            <div class="skeleton-row" v-for="i in 5" :key="i"></div>
          </div>

          <div v-else-if="!dailyDetailRows.length" class="empty-state">
            <div class="empty-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <h4>Aucune donnée disponible</h4>
            <p>Il n'y a pas de commandes validées pour cette date.</p>
          </div>

          <div v-else class="table-container">
            <table class="modern-table">
              <thead>
                <tr>
                  <th>Réf. Commande</th>
                  <th>Produit</th>
                  <th>Catégorie</th>
                  <th class="text-center">Quantité</th>
                  <th class="text-right">Prix Unit.</th>
                  <th class="text-right">Sous-total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in dailyDetailRows" :key="`${row.orderId}-${row.productId}-${idx}`">
                  <td class="cell-ref">#{{ row.orderReference || row.orderId }}</td>
                  <td class="cell-product">{{ row.productName || 'Produit' }}</td>
                  <td>
                    <span class="cat-tag">{{ getCategoryName(row.categoryId) }}</span>
                  </td>
                  <td class="text-center">{{ row.quantity }}</td>
                  <td class="text-right">{{ formatCurrency(row.unitPriceTtc) }}</td>
                  <td class="text-right font-bold">{{ formatCurrency(row.lineTotalTtc) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  max-width: 1400px;
  margin: 0 auto;
}

/* Header Section */
.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 32px;
}

.header-badge {
  display: inline-block;
  padding: 4px 10px;
  background: var(--accent);
  color: #111111;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  border-radius: 4px;
  margin-bottom: 8px;
  letter-spacing: 0.05em;
}

.dashboard-header h1 {
  font-size: 32px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 4px 0;
}

.header-desc {
  color: var(--text-muted);
  font-size: 14px;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

/* Date Selector */
.date-selector {
  display: flex;
  background: var(--surface);
  border: 1px solid var(--border);
  padding: 4px;
  border-radius: 10px;
  box-shadow: var(--shadow-sm);
}

.filter-date {
  border: none;
  background: transparent;
  padding: 6px 10px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  outline: none;
}

.btn--today {
  background: var(--bg);
  border: 1px solid var(--border);
  font-size: 11px;
  height: 32px;
  padding: 0 12px;
}

.btn--refresh {
  background: #111111;
  color: var(--accent);
  border: none;
  height: 42px;
  padding: 0 20px;
  border-radius: 10px;
  font-weight: 600;
  box-shadow: 0 8px 16px -4px rgba(0, 0, 0, 0.2);
}

.btn--refresh:hover {
  background: #000;
  transform: translateY(-2px);
  color: #ffffff;
}

/* Stats Overview */
.stats-overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 20px;
  margin-bottom: 32px;
}

.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  padding: 24px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  gap: 20px;
  transition: all var(--transition-base);
}

.stat-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
  border-color: var(--accent-border);
}

.stat-icon-wrapper {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-icon-wrapper.daily { background: rgba(246, 194, 26, 0.15); color: #b58d00; }
.stat-icon-wrapper.daily-total { background: rgba(76, 195, 138, 0.15); color: #2d7a56; }
.stat-icon-wrapper.total { background: rgba(79, 155, 211, 0.15); color: #2c6896; }
.stat-icon-wrapper.total-all { background: #111111; color: var(--accent); }

.stat-label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  margin-bottom: 4px;
  letter-spacing: 0.05em;
}

.stat-main-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text);
  line-height: 1;
}

.stat-loading { width: 40px; height: 24px; border-radius: 4px; }
.stat-loading.wide { width: 80px; }

/* Main Exploration Card */
.explorer-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.explorer-header {
  padding: 24px 32px;
  border-bottom: 1px solid var(--border-light);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title-with-count {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 4px;
}

.explorer-header h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.count-badge {
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 6px;
}

.subtitle {
  font-size: 13px;
  color: var(--text-muted);
}

.explorer-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #111111;
  padding: 8px 16px;
  border-radius: 12px;
  color: #fff;
}

.total-label { font-size: 11px; opacity: 0.7; font-weight: 500; }
.total-value { font-size: 16px; font-weight: 700; color: var(--accent); }

/* Explorer Body */
.explorer-body {
  padding: 0;
}

.table-container {
  overflow-x: auto;
}

.modern-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.modern-table thead th {
  background: var(--bg);
  color: var(--text-muted);
  font-weight: 600;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  text-align: left;
  padding: 16px 24px;
  border-bottom: 1px solid var(--border);
}

.modern-table tbody td {
  padding: 16px 24px;
  border-bottom: 1px solid var(--border-light);
  color: var(--text-secondary);
}

.modern-table tbody tr:hover {
  background: var(--surface-hover);
}

.cell-ref { font-family: monospace; font-weight: 600; color: var(--text) !important; }
.cell-product { font-weight: 500; color: var(--text) !important; }

.cat-tag {
  display: inline-block;
  padding: 2px 8px;
  background: var(--bg);
  border: 1px solid var(--border);
  font-size: 10px;
  color: var(--text-muted);
  border-radius: 4px;
}

.text-center { text-align: center !important; }
.text-right { text-align: right !important; }
.font-bold { font-weight: 700; color: var(--text) !important; }

/* States */
.empty-state {
  padding: 80px 40px;
  text-align: center;
  color: var(--text-muted);
}

.empty-icon {
  margin-bottom: 16px;
  opacity: 0.4;
}

.empty-state h4 { margin: 0 0 8px 0; color: var(--text); }

.detail-skeleton { padding: 24px; display: grid; gap: 12px; }
.skeleton-row { height: 40px; background: var(--bg); border-radius: 8px; animation: pulse 2s infinite; }

.spin { animation: spin 1s linear infinite; }

@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 900px) {
  .dashboard-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 20px;
  }
  .header-actions { width: 100%; justify-content: space-between; }
  .modern-table thead { display: none; }
  .modern-table td { display: block; text-align: right; padding: 10px 24px; }
  .modern-table td::before { content: attr(data-label); float: left; font-weight: 600; font-size: 12px; color: var(--text-muted); }
}
</style>
