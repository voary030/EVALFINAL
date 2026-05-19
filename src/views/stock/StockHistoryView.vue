<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { getProducts } from '../../api/products'
import { getStockMovementsFromModule } from '../../api/stockModule'
import { getProductCombinations } from '../../api/stock'
import { computeDailyStats } from '../../services/stock/stockService'

// ─── Produits (pour le select) ────────────────────────────────────────────────
const products        = ref([])
const productsLoading = ref(false)

async function loadProducts() {
  productsLoading.value = true
  try {
    const result = await getProducts({ page: 1, pageSize: 200, sort: { field: 'name', direction: 'ASC' } })
    products.value = result.items
  } catch { /* non bloquant */ }
  finally { productsLoading.value = false }
}

// ─── Sélection produit ────────────────────────────────────────────────────────
const selectedProductId   = ref('')
const selectedAttributeId = ref('0')
const activeProductId     = ref('')
const activeAttributeId   = ref('0')

// ─── Déclinaisons ─────────────────────────────────────────────────────────────
const combinations        = ref([])
const combinationsLoading = ref(false)
const hasCombinations     = computed(() => combinations.value.length > 0)

watch(selectedProductId, async (newId) => {
  selectedAttributeId.value = '0'
  combinations.value = []
  if (!newId) return
  combinationsLoading.value = true
  try {
    combinations.value = await getProductCombinations(newId)
  } catch { /* non-bloquant */ }
  finally { combinationsLoading.value = false }
})

const selectedProduct = computed(() =>
  products.value.find((p) => String(p.id) === String(selectedProductId.value)) || null
)

const selectedCombination = computed(() => {
  if (!selectedAttributeId.value || selectedAttributeId.value === '0') return null
  return combinations.value.find((c) => String(c.id) === String(selectedAttributeId.value)) || null
})

function handleValider() {
  activeProductId.value   = selectedProductId.value
  activeAttributeId.value = selectedAttributeId.value
  page.value = 1
  if (activeProductId.value) load()
}

function handleReset() {
  selectedProductId.value   = ''
  selectedAttributeId.value = '0'
  activeProductId.value     = ''
  activeAttributeId.value   = '0'
  combinations.value        = []
  currentStock.value        = 0
  page.value                = 1
  load()
}

// ─── Mouvements ───────────────────────────────────────────────────────────────
const movements    = ref([])
const loading      = ref(false)
const error        = ref('')
const total        = ref(0)
const currentStock = ref(0)
const PAGE_SIZE    = 100   // module gère jusqu'à 500 côté PS

// Pagination client-side sur les données chargées (module retourne tout d'un coup)
const page      = ref(1)
const PAGE_DISPLAY = 25
const totalPages = computed(() => Math.max(1, Math.ceil(movements.value.length / PAGE_DISPLAY)))
const hasMore    = computed(() => page.value < totalPages.value)
const pagedMovements = computed(() => {
  const start = (page.value - 1) * PAGE_DISPLAY
  return movements.value.slice(start, start + PAGE_DISPLAY)
})

async function load() {
  if (!activeProductId.value) {
    movements.value = []
    total.value     = 0
    currentStock.value = 0
    return
  }

  loading.value = true
  error.value   = ''
  try {
    const attrId = activeAttributeId.value !== '0' ? parseInt(activeAttributeId.value, 10) : undefined
    const result = await getStockMovementsFromModule({
      id_product: activeProductId.value,
      ...(attrId ? { id_product_attribute: attrId } : {}),
      product_name: selectedProduct.value?.name || '',
      limit:      PAGE_SIZE,
    })

    movements.value    = result.movements
    total.value        = result.total
    // Stock = cumul des mouvements (entrées − « livré ») uniquement.
    // « paiement accepté » n'a pas de mouvement → n'impacte pas ce chiffre.
    currentStock.value = result.movements.reduce(
      (s, m) => s + (m.quantity_delta || 0), 0
    )
    page.value         = 1
  } catch (err) {
    error.value = err?.message || 'Erreur lors du chargement.'
  } finally {
    loading.value = false
  }
}

function prevPage() { if (page.value > 1)         page.value-- }
function nextPage() { if (page.value < totalPages.value) page.value++ }

onMounted(() => { loadProducts() })

// ─── Onglets ──────────────────────────────────────────────────────────────────
const activeTab = ref('table')

// ─── Stats (sur tous les mouvements chargés) ─────────────────────────────────
const globalStats = computed(() => {
  const all      = movements.value
  const totalIn  = all.reduce((s, m) => s + (m.quantity_delta > 0 ?  m.quantity_delta : 0), 0)
  const totalOut = all.reduce((s, m) => s + (m.quantity_delta < 0 ? -m.quantity_delta : 0), 0)
  return { count: all.length, totalIn, totalOut }
})

// ─── Graphique ────────────────────────────────────────────────────────────────
const dailyStats = computed(() => computeDailyStats(movements.value))

// ─── Constantes graphique (style simple, ligne unique) ──────────────────────
const CHART_W    = 720
const CHART_H    = 260
const PAD        = { left: 44, right: 20, top: 18, bottom: 90 }
const innerW     = CHART_W - PAD.left - PAD.right
const innerH     = CHART_H - PAD.top - PAD.bottom
const STOCK_BOT  = PAD.top + innerH

// Construit un path en lignes droites (style simple comme l'exemple)
function linePath(pts) {
  if (!pts.length) return ''
  if (pts.length === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`
  for (let i = 1; i < pts.length; i++) {
    d += ` L${pts[i].x.toFixed(1)},${pts[i].y.toFixed(1)}`
  }
  return d
}

const chartData = computed(() => {
  const days = dailyStats.value
  if (!days.length) return null

  const xStep = innerW / Math.max(days.length - 1, 1)
  const toX   = (i) => PAD.left + i * xStep

  // ─ Courbe stock : lignes droites entre points ─────────────────────────────
  const yMax        = Math.max(...days.map((d) => d.stock_end), 1) * 1.2
  const toY         = (v) => PAD.top + innerH - (v / yMax) * innerH
  const stockPoints = days.map((d, i) => ({ x: toX(i), y: toY(d.stock_end), d, i }))
  const stockPath   = linePath(stockPoints)
  const areaPath    = stockPoints.length > 1
    ? `${linePath(stockPoints)} L${toX(days.length - 1).toFixed(1)},${STOCK_BOT} L${toX(0).toFixed(1)},${STOCK_BOT} Z`
    : ''

  // Grille horizontale — 4 paliers comme dans l'exemple
  const yLines = Array.from({ length: 4 }, (_, i) => ({
    y: toY((yMax / 3) * i), label: Math.round((yMax / 3) * i),
  }))

  const step    = Math.max(1, Math.ceil(days.length / 8))
  const xLabels = days
    .map((d, i) => ({ i, d }))
    .filter(({ i }) => i % step === 0 || i === days.length - 1)
    .map(({ d, i }) => ({ x: toX(i), label: d.day.slice(5) }))

  return { stockPath, areaPath, stockPoints, yLines, xLabels }
})

const tooltip  = ref(null)
const tooltipX = ref(0)
const tooltipY = ref(0)
function showTooltip(pt) { tooltip.value = pt.d; tooltipX.value = pt.x; tooltipY.value = pt.y }
function hideTooltip()   { tooltip.value = null }

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(str) {
  if (!str) return '—'
  try {
    return new Date(str).toLocaleString('fr-FR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch { return str }
}

function deltaClass(delta) {
  return Number(delta) > 0 ? 'delta-pos' : Number(delta) < 0 ? 'delta-neg' : 'delta-zero'
}
</script>

<template>
  <div class="stock-history-page animate-fade-in">

    <!-- En-tête -->
    <div class="page-header">
      <div>
        <h1>Historique des Mouvements</h1>
      </div>
      <button class="btn btn--outline btn--sm" @click="load" :disabled="loading">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" :class="{ spinning: loading }">
          <path d="M12 7A5 5 0 114.5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M4 1l.5 3L7 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        Actualiser
      </button>
    </div>

    <!-- Sélecteur produit -->
    <div class="card filter-card">
      <div class="filter-row">
        <div class="select-wrap">
          <label class="label">Produit</label>
          <select v-model="selectedProductId" class="input select product-select" :disabled="productsLoading">
            <option value="">— Tous les produits —</option>
            <option v-for="p in products" :key="p.id" :value="String(p.id)">
              {{ p.name }}{{ p.reference ? ` · ${p.reference}` : '' }}
            </option>
          </select>
        </div>

        <div v-if="selectedProductId && (combinationsLoading || hasCombinations)" class="select-wrap select-wrap--combo">
          <label class="label">Déclinaison</label>
          <select v-model="selectedAttributeId" class="input select" :disabled="combinationsLoading">
            <option value="0">{{ combinationsLoading ? 'Chargement…' : 'Toutes les déclinaisons' }}</option>
            <option v-for="c in combinations" :key="c.id" :value="String(c.id)">
              #{{ c.id }}{{ c.reference ? ` — ${c.reference}` : '' }}
            </option>
          </select>
        </div>

        <div class="filter-actions">
          <button class="btn btn--primary" @click="handleValider" :disabled="loading">Valider</button>
          <button class="btn btn--outline" @click="handleReset" :disabled="loading || (!selectedProductId && !activeProductId)">
            Tout afficher
          </button>
        </div>
      </div>

      <div v-if="activeProductId && selectedProduct" class="active-filter">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.4"/>
          <path d="M5 7l2 2 2-2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        Filtré sur :
        <strong>{{ selectedProduct.name }}</strong>
        <code v-if="selectedProduct.reference">{{ selectedProduct.reference }}</code>
        <span v-if="selectedCombination" class="combo-badge">
          Décl. #{{ selectedCombination.id }}{{ selectedCombination.reference ? ` — ${selectedCombination.reference}` : '' }}
        </span>
        <span v-if="activeProductId && (activeAttributeId !== '0' || !hasCombinations)" class="stock-badge">
          Stock (mouvements) : {{ currentStock }}
        </span>
      </div>
    </div>

    <!-- Erreur -->
    <div v-if="error" class="alert-error">{{ error }}</div>

    <!-- Chargement -->
    <div v-if="loading && !movements.length" class="loading-state">
      <span class="spinner-dark"></span> Chargement…
    </div>

    <template v-else-if="movements.length || (!loading && !error)">

      <!-- Stats -->
      <div v-if="movements.length" class="stats-row">
        <div class="stat-card">
          <span class="stat-value">{{ globalStats.count }}</span>
          <span class="stat-label">Total mouvements</span>
        </div>
        <div class="stat-sep"></div>
        <div class="stat-card">
          <span class="stat-value stat-green">+{{ globalStats.totalIn }}</span>
          <span class="stat-label">Entrées (page)</span>
        </div>
        <div class="stat-sep"></div>
        <div class="stat-card">
          <span class="stat-value stat-red">-{{ globalStats.totalOut }}</span>
          <span class="stat-label">Sorties (page)</span>
        </div>
        <template v-if="activeProductId">
          <div class="stat-sep"></div>
          <div class="stat-card">
            <span class="stat-value" style="color:var(--accent)">{{ currentStock }}</span>
            <span class="stat-label">Stock (mouvements)</span>
          </div>
        </template>
      </div>

      <!-- Onglets -->
      <div v-if="movements.length" class="tabs">
        <button class="tab" :class="{ active: activeTab === 'table' }" @click="activeTab = 'table'">Tableau</button>
        <button class="tab" :class="{ active: activeTab === 'chart' }" @click="activeTab = 'chart'">
          Graphique journalier
          <span v-if="!activeProductId" class="tab-hint">— sélectionner un produit</span>
        </button>
      </div>

      <!-- Tableau -->
      <div v-if="activeTab === 'table'" class="card table-card">
        <div v-if="!movements.length" class="no-results">Aucun mouvement trouvé.</div>
        <template v-else>
          <div class="table-wrap">
            <table class="mv-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Produit</th>
                  <th>Référence</th>
                  <th>Mouvement</th>
                  <th>Motif</th>
                  <th>Employé</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in pagedMovements" :key="m.id">
                  <td class="date-cell">{{ formatDate(m.date_add) }}</td>
                  <td class="name-cell">
                    {{ m.product_name || selectedProduct?.name || ('Produit #' + m.id_product) }}
                    <span v-if="m.id_product_attribute && m.id_product_attribute !== '0'" class="attr-badge">
                      #{{ m.id_product_attribute }}
                    </span>
                  </td>
                  <td><code class="ref-code">{{ m.reference || '—' }}</code></td>
                  <td class="num-cell">
                    <span class="delta-badge" :class="deltaClass(m.quantity_delta)">
                      {{ Number(m.quantity_delta) > 0 ? '+' : '' }}{{ m.quantity_delta }}
                    </span>
                  </td>
                  <td><span class="reason-badge">{{ m.reason || '—' }}</span></td>
                  <td class="emp-cell">
                    {{ m.employee_firstname || m.employee_lastname
                      ? `${m.employee_firstname} ${m.employee_lastname}`.trim()
                      : '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="pagination">
            <button class="btn btn--outline btn--sm" @click="prevPage" :disabled="page <= 1">‹ Préc.</button>
            <span class="page-info">Page {{ page }} / {{ totalPages }} — {{ movements.length }} mouvement{{ movements.length > 1 ? 's' : '' }}</span>
            <button class="btn btn--outline btn--sm" @click="nextPage" :disabled="!hasMore">Suiv. ›</button>
          </div>
        </template>
      </div>

      <!-- Graphique dual-zone (stock + delta) -->
      <div v-if="activeTab === 'chart'" class="chart-clean">

        <!-- En-tête -->
        <div class="cc-head">
          <div class="cc-head-left">
            <div class="cc-head-title">Évolution du stock
              <span v-if="selectedProduct" class="cc-head-name"> — {{ selectedProduct.name }}</span>
              <span v-if="activeAttributeId !== '0' && selectedCombination" class="cc-head-combo"> · Décl. #{{ selectedCombination.id }}</span>
            </div>
          </div>
          <div v-if="activeProductId && dailyStats.length" class="cc-head-meta">
            <span class="cc-chip cc-chip--up">
              <span class="cc-chip-dot"></span>+{{ globalStats.totalIn }} entrées
            </span>
            <span class="cc-chip cc-chip--dn">
              <span class="cc-chip-dot"></span>−{{ globalStats.totalOut }} sorties
            </span>
            <span class="cc-chip cc-chip--stock">
              {{ currentStock }} en stock
            </span>
          </div>
        </div>

        <!-- États vides -->
        <div v-if="!activeProductId" class="cc-empty">Sélectionnez un produit pour afficher l'évolution du stock.</div>
        <div v-else-if="!dailyStats.length" class="cc-empty">Aucun mouvement pour ce produit.</div>

        <template v-else-if="chartData">
          <!-- SVG simple : courbe + zone (style épuré) -->
          <div class="cc-svg-wrap">
            <svg :viewBox="`0 0 ${CHART_W} ${CHART_H}`" class="cc-svg" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="ccFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stop-color="#3b82f6" stop-opacity="0.18"/>
                  <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.02"/>
                </linearGradient>
              </defs>

              <!-- Grille horizontale légère -->
              <line v-for="t in chartData.yLines" :key="'g'+t.y"
                :x1="PAD.left" :y1="t.y" :x2="PAD.left + innerW" :y2="t.y"
                stroke="rgba(0,0,0,0.06)" stroke-width="1"/>

              <!-- Labels Y -->
              <text v-for="t in chartData.yLines" :key="'yl'+t.y"
                :x="PAD.left - 10" :y="t.y + 4"
                text-anchor="end" font-size="11" font-family="Inter, system-ui, sans-serif"
                fill="rgba(0,0,0,0.35)">{{ t.label }}</text>

              <!-- Zone de remplissage bleue -->
              <path :d="chartData.areaPath" fill="url(#ccFill)" class="cc-area"/>

              <!-- Courbe (lignes droites, bleue) -->
              <path :d="chartData.stockPath" fill="none"
                stroke="#3b82f6" stroke-width="2"
                stroke-linejoin="round" stroke-linecap="round"
                class="cc-line" pathLength="1"/>

              <!-- Points cliquables -->
              <g v-for="pt in chartData.stockPoints" :key="'pt'+pt.d.day+pt.i" class="cc-dot-g">
                <circle :cx="pt.x" :cy="pt.y" r="10" class="cc-dot-halo"
                  fill="#3b82f6" opacity="0.15"/>
                <circle :cx="pt.x" :cy="pt.y" r="4"
                  fill="var(--surface)"
                  stroke="#3b82f6" stroke-width="2"
                  class="cc-dot"
                  :style="{ animationDelay: `${0.6 + pt.i * 0.04}s` }"
                  @mouseenter="showTooltip(pt)" @mouseleave="hideTooltip"/>
              </g>

              <!-- Labels X -->
              <text v-for="l in chartData.xLabels" :key="'xl'+l.x"
                :x="l.x" :y="PAD.top + innerH + 22"
                text-anchor="middle" font-size="11" font-family="Inter, system-ui, sans-serif"
                fill="rgba(0,0,0,0.35)">{{ l.label }}</text>

              <!-- Labels X verticaux (rotation -90°) -->
              <text v-for="l in chartData.xLabels" :key="'xl'+l.x"
                :x="l.x" :y="STOCK_BOT + 8"
                text-anchor="end" font-size="10" fill="var(--text-muted)"
                :transform="`rotate(-90, ${l.x}, ${STOCK_BOT + 8})`">{{ l.label }}</text>

              <!-- Tooltip (thème app) -->
              <g v-if="tooltip">
                <rect
                  :x="tooltipX > CHART_W - 190 ? tooltipX - 152 : tooltipX + 14"
                  :y="Math.max(tooltipY - 80, PAD.top + 4)"
                  width="138" height="74" rx="9"
                  fill="#ffffff" stroke="rgba(0,0,0,0.12)" stroke-width="1"
                  style="filter:drop-shadow(0 8px 18px rgba(0,0,0,.12))"/>
                <text
                  :x="tooltipX > CHART_W - 190 ? tooltipX - 140 : tooltipX + 26"
                  :y="Math.max(tooltipY - 58, PAD.top + 26)"
                  font-size="10.5" font-family="Inter, system-ui, sans-serif"
                  fill="rgba(0,0,0,0.45)">{{ tooltip.day }}</text>
                <text
                  :x="tooltipX > CHART_W - 175 ? tooltipX - 134 : tooltipX + 22"
                  :y="Math.max(tooltipY - 33, PAD.top + 39)"
                  font-size="18" font-weight="700" fill="#3b82f6">
                  {{ tooltip.stock_end }}
                  <tspan font-size="11" font-weight="400" fill="var(--text-muted)" dx="2">unités</tspan>
                </text>
                <text
                  :x="tooltipX > CHART_W - 190 ? tooltipX - 140 : tooltipX + 26"
                  :y="Math.max(tooltipY - 12, PAD.top + 68)"
                  font-size="10.5" font-family="Inter, system-ui, sans-serif">
                  <tspan fill="#4ade80">+{{ tooltip.entries }}</tspan>
                  <tspan fill="rgba(0,0,0,0.25)" dx="5">·</tspan>
                  <tspan fill="#f87171" dx="5">−{{ tooltip.exits }}</tspan>
                </text>
              </g>
            </svg>
          </div>

          <!-- Légende -->
          <div class="cc-legend">
            <span class="ccl"><span class="ccl-line" style="background:#3b82f6"></span> Niveau de stock</span>
            <span class="ccl"><span class="ccl-dot" style="background:#fff;border:2px solid #3b82f6"></span> Point de mesure</span>
          </div>

          <!-- Tableau journalier -->
          <div class="cc-daily">
            <table class="mv-table">
              <thead>
                <tr><th>Jour</th><th>Stock début</th><th>Entrées</th><th>Sorties</th><th>Stock fin</th><th>Variation</th></tr>
              </thead>
              <tbody>
                <tr v-for="d in [...dailyStats].reverse()" :key="d.day">
                  <td class="date-cell">{{ d.day }}</td>
                  <td class="num-cell">{{ d.stock_start }}</td>
                  <td class="num-cell"><span v-if="d.entries" class="delta-badge delta-pos">+{{ d.entries }}</span><span v-else class="muted">0</span></td>
                  <td class="num-cell"><span v-if="d.exits" class="delta-badge delta-neg">-{{ d.exits }}</span><span v-else class="muted">0</span></td>
                  <td class="num-cell"><strong>{{ d.stock_end }}</strong></td>
                  <td class="num-cell">
                    <span class="delta-badge" :class="deltaClass(d.stock_end - d.stock_start)">
                      {{ d.stock_end - d.stock_start > 0 ? '+' : '' }}{{ d.stock_end - d.stock_start }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>

    </template>
  </div>
</template>

<style scoped>
.stock-history-page { max-width: 1100px; }

.page-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.page-header h1 { margin-bottom: 4px; }
.page-desc { font-size: 13px; color: var(--text-muted); }
.page-desc code { font-size: 11.5px; background: var(--bg); padding: 1px 5px; border-radius: 3px; }

.card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 18px 20px; margin-bottom: 14px; box-shadow: none; }

.filter-card { padding: 16px 20px; }
.filter-row { display: flex; align-items: flex-end; gap: 12px; }
.select-wrap { flex: 1; display: flex; flex-direction: column; gap: 5px; }
.product-select { width: 100%; }

.select-wrap--combo { flex: 0 0 220px; }
.filter-actions { display: flex; gap: 8px; flex-shrink: 0; align-self: flex-end; }

.active-filter { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding: 8px 12px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-sm); font-size: 12.5px; flex-wrap: wrap; }
.active-filter code { font-size: 11.5px; background: var(--surface); padding: 1px 5px; border-radius: 3px; }
.combo-badge  { font-size: 10.5px; font-weight: 700; color: var(--accent); background: var(--surface); padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); text-transform: uppercase; letter-spacing: 0.08em; }
.stock-badge  { margin-left: auto; font-size: 10.5px; font-weight: 700; color: var(--accent); background: var(--surface); padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); text-transform: uppercase; letter-spacing: 0.08em; }

.alert-error { padding: 12px 16px; background: #fce4ec; border: 1px solid #f48fb1; border-radius: var(--radius-md); color: #c62828; font-size: 13px; margin-bottom: 14px; }

.loading-state { display: flex; align-items: center; gap: 10px; padding: 32px; color: var(--text-muted); font-size: 14px; justify-content: center; }

.stats-row { display: flex; align-items: center; gap: 18px; padding: 12px 20px; background: var(--surface); border: 1px dashed var(--border); border-radius: var(--radius-md); margin-bottom: 12px; box-shadow: none; flex-wrap: wrap; }
.stat-card  { display: flex; align-items: baseline; gap: 8px; }
.stat-value { font-size: 20px; font-weight: 800; color: var(--text); }
.stat-green { color: #2e7d32; }
.stat-red   { color: #c62828; }
.stat-label { font-size: 10px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; }
.stat-sep   { width: 1px; height: 24px; background: var(--border); }

.tabs { display: flex; gap: 6px; margin-bottom: 8px; border-bottom: 1px solid var(--border); }
.tab  { padding: 8px 14px; border: 1px solid var(--border); border-bottom: none; border-radius: var(--radius-sm) var(--radius-sm) 0 0; background: var(--bg); color: var(--text-muted); font-size: 11px; font-weight: 700; cursor: pointer; text-transform: uppercase; letter-spacing: 0.12em; }
.tab.active { background: var(--surface); color: var(--text); border-color: var(--border); }
.tab-hint   { font-size: 10px; font-weight: 500; color: var(--text-muted); margin-left: 4px; letter-spacing: 0; text-transform: none; }

.table-card { border-radius: 0 0 var(--radius-md) var(--radius-md); }
.table-wrap { overflow-x: auto; }
.mv-table { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 600px; }
.mv-table th { padding: 8px 10px; text-align: left; font-size: 10px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.12em; border-bottom: 1px solid var(--border); white-space: nowrap; }
.mv-table td { padding: 9px 10px; border-bottom: 1px solid var(--border-light); vertical-align: middle; }
.mv-table tr:last-child td { border-bottom: none; }
.mv-table tr:hover td { background: var(--bg); }

.date-cell  { white-space: nowrap; font-size: 12px; color: var(--text-muted); }
.name-cell  { font-weight: 500; max-width: 200px; }
.num-cell   { text-align: right; white-space: nowrap; }
.emp-cell   { font-size: 12px; }

.ref-code   { font-size: 11.5px; background: var(--bg); padding: 1px 5px; border-radius: 3px; font-family: monospace; color: var(--text-muted); }
.attr-badge { font-size: 10.5px; background: var(--bg); color: var(--text-muted); padding: 1px 5px; border-radius: 8px; white-space: nowrap; margin-left: 4px; }

.delta-badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 700; border: 1px solid var(--border); background: transparent; }
.delta-pos  { color: #2e7d32; border-color: rgba(46, 125, 50, 0.25); }
.delta-neg  { color: #c62828; border-color: rgba(198, 40, 40, 0.25); }
.delta-zero { color: var(--text-muted); border-color: var(--border); }

.reason-badge { font-size: 10px; background: var(--bg); padding: 2px 7px; border-radius: 999px; color: var(--accent); font-weight: 700; white-space: nowrap; text-transform: uppercase; letter-spacing: 0.08em; border: 1px solid var(--border); }
.muted { color: var(--text-muted); font-size: 12px; }
.no-results { padding: 28px; text-align: center; color: var(--text-muted); font-size: 14px; }

.pagination { display: flex; align-items: center; justify-content: space-between; padding-top: 12px; margin-top: 4px; border-top: 1px solid var(--border); }
.page-info  { font-size: 10px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; }

.btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 600; cursor: pointer; border: 1px solid transparent; transition: all var(--transition-fast); white-space: nowrap; text-transform: uppercase; letter-spacing: 0.1em; }
.btn--primary { background: var(--accent); color: #111111; }
.btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.btn--outline { background: var(--surface); border-color: var(--border); color: var(--text); }
.btn--outline:hover:not(:disabled) { border-color: var(--accent-border); color: var(--accent); }
.btn--sm  { padding: 6px 10px; font-size: 10px; }
.btn:disabled { opacity: 0.4; cursor: not-allowed; }

.label  { font-size: 11px; font-weight: 600; color: var(--text); text-transform: uppercase; letter-spacing: 0.1em; }
.input  { padding: 9px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); font-size: 12.5px; background: var(--bg); color: var(--text); }
.input:focus { outline: none; border-color: var(--accent-border); }
.select { cursor: pointer; }

/* ── Modern Chart Pro ──────────────────────────────────────────────────────── */
.chart-pro {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 18px 20px 16px;
  margin-bottom: 14px;
  box-shadow: var(--shadow-xs);
}

/* Subtle grid dot background */
.chart-pro::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    radial-gradient(circle, rgba(17, 17, 17, 0.06) 1px, transparent 1px);
  background-size: 28px 28px;
  pointer-events: none;
}

/* Glow top-left accent */
.chart-pro::after {
  content: '';
  position: absolute;
  top: -60px;
  left: -60px;
  width: 220px;
  height: 220px;
  background: radial-gradient(circle, rgba(246, 194, 26, 0.2) 0%, transparent 70%);
  pointer-events: none;
}

/* Header */
.cp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
  position: relative;
  z-index: 1;
}
.cp-title {
  font-size: 14.5px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.01em;
  margin-bottom: 3px;
}
.cp-subtitle {
  font-size: 12px;
  color: rgba(15,23,42,0.5);
}
.cp-kpi { text-align: right; }
.cp-kpi-val {
  font-size: 30px;
  font-weight: 800;
  color: #00d4aa;
  line-height: 1;
  letter-spacing: -0.02em;
  text-shadow: 0 0 24px rgba(0, 212, 170, 0.45);
}
.cp-kpi-lbl {
  font-size: 10.5px;
  color: rgba(15,23,42,0.45);
  margin-top: 4px;
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

/* Empty state */
.cp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 52px 24px;
  color: rgba(15,23,42,0.5);
  font-size: 13.5px;
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
}

/* SVG */
.cc-svg-wrap { overflow: hidden; }
.cc-svg      { width: 100%; height: auto; display: block; }

/* Animations */
.cc-line {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: ccDraw 1.3s cubic-bezier(0.65, 0, 0.35, 1) 0.1s forwards;
}
.cc-area {
  opacity: 0;
  animation: ccFade 0.8s ease 0.6s forwards;
}
.cc-dot {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: ccPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  cursor: pointer;
}
.cc-dot-g .cc-dot-halo { opacity: 0; transition: opacity 0.2s; }
.cc-dot-g:hover .cc-dot-halo { opacity: 1; }
.cc-bar {
  opacity: 0;
  animation: ccFade 0.4s ease forwards;
}

.cp-bar {
  opacity: 0;
  animation: cpFadeArea 0.8s ease 0.35s forwards;
}
.cp-bar--in  { fill: rgba(74, 222, 128, 0.35); }
.cp-bar--out { fill: rgba(248, 113, 113, 0.35); }

@keyframes cpDrawLine {
  to { stroke-dashoffset: 0; }
}
@keyframes cpFadeArea {
  to { opacity: 1; }
}
@keyframes cpPopDot {
  from { opacity: 0; transform: scale(0.2); }
  to   { opacity: 1; transform: scale(1); }
}

/* Légende */
.cc-legend {
  display: flex;
  gap: 14px;
  margin-top: 10px;
  font-size: 11.5px;
  color: rgba(15,23,42,0.55);
  position: relative;
  z-index: 1;
}
.cpl-item { display: flex; align-items: center; gap: 5px; }
.cpl-dot  { display: inline-block; width: 8px; height: 8px; border-radius: 50%; }
.cpl-dot--stock { background: #00d4aa; box-shadow: 0 0 6px rgba(0,212,170,0.5); }
.cpl-dot--in    { background: #4ade80; }
.cpl-dot--out   { background: #f87171; }
.cpl-sep { color: rgba(15,23,42,0.25); }

/* Daily table inside chart */
.cp-daily-wrap {
  margin-top: 18px;
  border-top: 1px solid rgba(15,23,42,0.08);
  padding-top: 14px;
  position: relative;
  z-index: 1;
}
.cp-daily-tbl th { color: rgba(15,23,42,0.5) !important; border-bottom-color: rgba(15,23,42,0.08) !important; }
.cp-daily-tbl td { color: rgba(15,23,42,0.72); border-bottom-color: rgba(15,23,42,0.06) !important; }
.cp-daily-tbl tr:hover td { background: rgba(15,23,42,0.03) !important; }

.spinner-dark { display: inline-block; width: 16px; height: 16px; border: 2px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.7s linear infinite; }
.spinning     { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 640px) {
  .filter-row { flex-direction: column; align-items: stretch; }
  .filter-actions { justify-content: flex-end; }
  .stats-row { gap: 10px; }
}
</style>
