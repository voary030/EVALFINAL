<script setup>
import { onMounted, ref, computed } from 'vue'
import { loadStatsByCategory } from '../../services/stats/statsService'

const loading = ref(false)
const error = ref('')
const rows = ref([])
const totals = ref({ sales: 0, purchases: 0, profit: 0, reserved: 0, available: 0, physical: 0, unitsSold: 0, cogs: 0, realProfit: 0, forecastedSales: 0 })
const orderCount = ref(0)

const fmtMoney = (v) => {
  const n = Number(v)
  return (Number.isFinite(n) ? n : 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
}
const fmtQty = (v) => Number(v || 0).toLocaleString('fr-FR')

const marginPct = computed(() => {
  const s = totals.value.sales
  return s > 0 ? ((totals.value.profit / s) * 100).toFixed(1) : '0.0'
})

const forecastedProfitValue = computed(() => {
  return totals.value.forecastedSales - totals.value.purchases
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await loadStatsByCategory()
    rows.value = res.rows
    totals.value = res.totals
    orderCount.value = res.orderCount
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="stats-page animate-fade-in">
    <!-- Header Section -->
    <header class="stats-header">
      <div class="header-main">
        <div class="title-wrapper">
          <span class="badge badge--dark">Analytics Hub</span>
          <h1>Statistiques de Performance</h1>
        </div>
        <p class="stats-desc">Ventes, bénéfices par catégorie et état du stock en temps réel.</p>
      </div>
      <div class="header-actions">
        <button class="btn-refresh" @click="load" :disabled="loading" title="Actualiser les données">
          <span class="refresh-icon" :class="{ 'is-loading': loading }">↻</span>
          {{ loading ? 'Synchronisation...' : 'Actualiser' }}
        </button>
      </div>
    </header>

    <div v-if="error" class="status-banner status-banner--error">
      <i class="error-icon">!</i>
      <span>{{ error }}</span>
    </div>

    <!-- KPI Grid -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon stat-icon--yellow">€</div>
        <div class="stat-content">
          <span class="stat-label">Chiffre d'Affaires Reel</span>
          <span class="stat-value">{{ fmtMoney(totals.sales) }}</span>
          <span class="stat-meta">Montant total HT</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon stat-icon--dark">↓</div>
        <div class="stat-content">
          <span class="stat-label">Coût Achat Stock</span>
          <span class="stat-value">{{ fmtMoney(totals.purchases) }}</span>
          <span class="stat-meta">Total acquis HT</span>
        </div>
      </div>

      <div class="stat-card stat-card--accent">
        <div class="stat-icon stat-icon--black">★</div>
        <div class="stat-content">
          <span class="stat-label">Bénéfice Net Global</span>
          <span class="stat-value" :class="{ 'text-negative': totals.profit < 0 }">
            {{ fmtMoney(totals.profit) }}
          </span>
          <div class="stat-footer">
            <span class="order-count">{{ orderCount }} commandes</span>
          </div>
        </div>
      </div>

      <div class="stat-card">

      </div>
      
      <div class="stat-card">
        <div class="stat-icon stat-icon--yellow">📈</div>
        <div class="stat-content">
          <span class="stat-label">Coût Achat Réel</span>
          <span class="stat-value">{{ fmtMoney(totals.cogs) }}</span>
          <span class="stat-meta">Coût des produits vendus</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon stat-icon--yellow">📈</div>
        <div class="stat-content">
          <span class="stat-label">Bénéfice Réel</span>
          <span class="stat-value" :class="{ 'text-negative': totals.realProfit < 0 }">{{ fmtMoney(totals.realProfit) }}</span>
          <span class="stat-meta">CA Réel - Coûts Achat Vendus</span>
        </div>
      </div>

      <!-- <div class="stat-card">
        <div class="stat-icon stat-icon--yellow">📈</div>
        <div class="stat-content">
          <span class="stat-label">CA Prévisionnel</span>
          <span class="stat-value">{{ fmtMoney(totals.forecastedSales) }}</span>
          <span class="stat-meta">Estimation de croissance</span>
        </div>
      </div>
      <div class="stat-card stat-card--accent">
        <div class="stat-icon stat-icon--black">✦</div>
        <div class="stat-content">
          <span class="stat-label">Bénéfice Prévisionnel</span>
          <span class="stat-value" :class="{ 'text-negative': (totals.forecastedSales - totals.purchases) < 0 }">
            {{ fmtMoney(totals.forecastedSales - totals.purchases) }}
          </span>
          <span class="stat-meta">CA Prévisionnel - Coûts Achat</span>
        </div>
      </div> -->
    </div>

    <div class="data-exploration">
      <!-- Table Category Profit -->
      <section class="explorer-card">
        <div class="card-header">
          <div class="card-title">
            <h3>Bénéfices par Catégorie</h3>
            <span class="card-subtitle">Analyse de rentabilité par segment</span>
          </div>
          <div class="card-info-tooltip">
            ⓘ
            <span class="tooltip-text">Bénéfice = Ventes (HT) − Coût d'achat de tout le stock de la catégorie.</span>
          </div>
        </div>
        
        <div class="table-container">
          <table class="modern-table">
            <thead>
              <tr>
                <th>Catégorie</th>
                <th class="text-right">Ventes</th>
                <th class="text-right">Coût Achat</th>
                <th class="text-right">Profit</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="4"><div class="loading-skeleton"></div></td>
              </tr>
              <tr v-else-if="!rows.length">
                <td colspan="4" class="empty-state">Aucune donnée disponible</td>
              </tr>
              <tr v-for="r in rows" :key="'b-' + r.id">
                <td class="font-bold">{{ r.name }}</td>
                <td class="text-right mono">{{ fmtMoney(r.sales) }}</td>
                <td class="text-right mono">{{ fmtMoney(r.purchases) }}</td>
                <td class="text-right mono font-bold" :class="r.profit >= 0 ? 'text-success' : 'text-danger'">
                  {{ fmtMoney(r.profit) }}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL</td>
                <td class="text-right mono">{{ fmtMoney(totals.sales) }}</td>
                <td class="text-right mono">{{ fmtMoney(totals.purchases) }}</td>
                <td class="text-right mono">{{ fmtMoney(totals.profit) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <!-- Table Stock -->
      <section class="explorer-card">
        <div class="card-header">
          <div class="card-title">
            <h3>Logistique & Stock</h3>
            <span class="card-subtitle">État des volumes par catégorie</span>
          </div>
        </div>
        
        <div class="table-container">
          <table class="modern-table">
            <thead>
              <tr>
                <th>Catégorie</th>
                <th class="text-right">Physique</th>
                <th class="text-right">Réservé</th>
                <th class="text-right">Disponible</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="4"><div class="loading-skeleton"></div></td>
              </tr>
              <tr v-else-if="!rows.length">
                <td colspan="4" class="empty-state">Aucune donnée disponible</td>
              </tr>
              <tr v-for="r in rows" :key="'s-' + r.id">
                <td class="font-bold">{{ r.name }}</td>
                <td class="text-right mono">{{ fmtQty(r.physical) }}</td>
                <td class="text-right mono text-muted">{{ fmtQty(r.reserved) }}</td>
                <td class="text-right mono font-bold highlight-cell">{{ fmtQty(r.available) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL UNITÉS</td>
                <td class="text-right mono">{{ fmtQty(totals.physical) }}</td>
                <td class="text-right mono">{{ fmtQty(totals.reserved) }}</td>
                <td class="text-right mono">{{ fmtQty(totals.available) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.stats-page {
  padding: 10px;
  max-width: 1400px;
  margin: 0 auto;
}

/* Header */
.stats-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}

.title-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.badge--dark {
  background: var(--text);
  color: var(--accent);
  padding: 4px 10px;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  border-radius: 4px;
  width: fit-content;
}

.stats-desc {
  color: var(--text-muted);
  font-size: 14px;
  margin-top: 4px;
}

.btn-refresh {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text);
  padding: 10px 20px;
  border-radius: 8px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-refresh:hover {
  background: var(--accent);
  border-color: var(--accent);
  color: #111;
}

.refresh-icon {
  font-size: 18px;
  display: inline-block;
}

.refresh-icon.is-loading {
  animation: spin 1s linear infinite;
}

/* KPI Grid */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 30px;
}

@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
}

.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  padding: 24px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 20px;
  transition: transform 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-4px);
  border-color: var(--accent);
}

.stat-card--accent {
  background: var(--accent);
  border-color: var(--accent);
  color: #111;
}

.stat-icon {
  width: 50px;
  height: 50px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: bold;
}

.stat-icon--yellow { background: rgba(246, 194, 26, 0.1); color: var(--accent); }
.stat-icon--dark { background: var(--bg); color: var(--text); }
.stat-icon--black { background: #111; color: var(--accent); }

.stat-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.stat-label {
  font-size: 11px;
  text-transform: uppercase;
  font-weight: 800;
  letter-spacing: 0.1em;
  opacity: 0.7;
}

.stat-value {
  font-size: 26px;
  font-weight: 800;
  margin: 2px 0;
}

.stat-meta {
  font-size: 12px;
  opacity: 0.6;
}

.stat-footer {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 5px;
}

.margin-badge {
  background: #111;
  color: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
}

.order-count {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.8;
}

/* Tables Section */
.data-exploration {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 20px;
}

.explorer-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
}

.card-header {
  padding: 20px;
  border-bottom: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.card-title h3 {
  font-size: 14px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 800;
}

.card-subtitle {
  font-size: 12px;
  color: var(--text-muted);
}

.card-info-tooltip {
  cursor: help;
  position: relative;
  background: var(--bg);
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

.tooltip-text {
  visibility: hidden;
  width: 200px;
  background-color: #111;
  color: #fff;
  text-align: center;
  padding: 10px;
  border-radius: 6px;
  position: absolute;
  z-index: 1;
  bottom: 125%;
  right: 0;
  opacity: 0;
  transition: opacity 0.3s;
  font-size: 11px;
  line-height: 1.4;
}

.card-info-tooltip:hover .tooltip-text {
  visibility: visible;
  opacity: 1;
}

.table-container {
  overflow-x: auto;
}

.modern-table {
  width: 100%;
  border-collapse: collapse;
}

.modern-table th {
  padding: 15px 20px;
  text-align: left;
  font-size: 10px;
  text-transform: uppercase;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border);
}

.modern-table td {
  padding: 12px 20px;
  font-size: 13px;
  border-bottom: 1px solid var(--border-light);
}

.modern-table tfoot td {
  padding: 15px 20px;
  background: var(--bg);
  font-weight: 800;
  font-size: 12px;
  border-top: 2px solid var(--border);
}

.text-right { text-align: right; }
.mono { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
.font-bold { font-weight: 700; }
.text-success { color: var(--success); }
.text-danger { color: var(--danger); }
.text-muted { color: var(--text-muted); }

.highlight-cell {
  background: rgba(246, 194, 26, 0.03);
}

.loading-skeleton {
  height: 200px;
  background: linear-gradient(90deg, var(--surface) 25%, var(--bg) 50%, var(--surface) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}

@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

@media (max-width: 1100px) {
  .data-exploration { grid-template-columns: 1fr; }
}

@media (max-width: 768px) {
  .stats-header { flex-direction: column; align-items: flex-start; gap: 15px; }
  .header-actions { width: 100%; }
  .btn-refresh { width: 100%; justify-content: center; }
}
</style>

