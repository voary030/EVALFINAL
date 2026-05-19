<script setup>
import { computed, onMounted, ref } from 'vue'
import OrdersList from '../../components/orders/OrdersList.vue'
import { getOrdersWithOpenCarts, getOrderStates, resolveOrderStateIdByLabel, updateOrderStatus } from '../../api/orders'
import { deliverOrder, cancelOrder } from '../../api/orderState'
import { getCustomersByIds } from '../../api/customers'

const orders = ref([])
const orderStates = ref([])
const customersMap = ref({})
const loading = ref(false)
const error = ref('')
const actionMessage = ref('')
const actionError = ref('')
const updatingIds = ref([])

const statusOptions = [
  { value: 'paiement effectue', label: 'Paiement effectué' },
  { value: 'annule', label: 'Annulé' },
]

const normalize = (value) => {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

const statusLabelById = computed(() => {
  const map = {}
  orderStates.value.forEach((state) => {
    if (state?.id) {
      map[state.id] = state.name || state.labels?.[0] || ''
    }
  })
  map.cart = 'Dans le panier'
  return map
})

const classifyStatus = (label) => {
  const text = normalize(label)
  if (text.includes('annul')) return 'cancelled'
  if (text.includes('erreur') || text.includes('echec') || text.includes('refuse')) return 'failed'
  if (text.includes('paiement') && (text.includes('accepte') || text.includes('effectue'))) return 'paid'
  return 'other'
}

const stats = computed(() => {
  const summary = { total: 0, paid: 0, cancelled: 0 }
  const items = orders.value
  summary.total = items.length

  items.forEach((order) => {
    const label = statusLabelById.value[order.statusId] || ''
    const bucket = classifyStatus(label)
    if (bucket === 'paid') summary.paid += 1
    if (bucket === 'cancelled') summary.cancelled += 1
  })

  return summary
})

const loadOrders = async () => {
  loading.value = true
  error.value = ''
  actionMessage.value = ''
  actionError.value = ''

  try {
    const [ordersResult, states] = await Promise.all([
      getOrdersWithOpenCarts(80),
      getOrderStates(),
    ])
    
    // Récupérer les noms des clients
    const customerIds = ordersResult.map(o => o.customerId).filter(Boolean)
    if (customerIds.length) {
      const customers = await getCustomersByIds(customerIds)
      const map = {}
      customers.forEach(c => {
        map[c.id] = `${c.firstname} ${c.lastname}`.trim()
      })
      customersMap.value = map
    }

    // Injecter les noms dans les commandes
    orders.value = ordersResult.map(o => ({
      ...o,
      customerName: customersMap.value[o.customerId] || `Client #${o.customerId}`
    }))
    
    orderStates.value = states
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    loading.value = false
  }
}

const handleUpdateStatus = async ({ orderId, statusValue }) => {
  if (!orderId || !statusValue) return
  if (String(orderId).startsWith('cart-')) return

  actionMessage.value = ''
  actionError.value = ''
  updatingIds.value = [...new Set([...updatingIds.value, orderId])]

  try {
    const stateId = await resolveOrderStateIdByLabel(statusValue)
    if (!stateId) {
      throw new Error(`Etat introuvable pour "${statusValue}".`)
    }

    await updateOrderStatus(orderId, stateId)

    orders.value = orders.value.map((order) => {
      if (order.id === orderId) {
        return { ...order, statusId: stateId }
      }
      return order
    })

    actionMessage.value = `Etat de la commande #${orderId} mis a jour.`
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : String(err)
  } finally {
    updatingIds.value = updatingIds.value.filter((id) => id !== orderId)
  }
}

const runStateAction = async (orderId, action, verb) => {
  if (!orderId || String(orderId).startsWith('cart-')) return
  actionMessage.value = ''
  actionError.value = ''
  updatingIds.value = [...new Set([...updatingIds.value, orderId])]
  try {
    const result = await action(orderId)
    actionMessage.value =
      `Commande #${orderId} ${verb} (état ${result.new_state}` +
      (result.movements_created ? `, ${result.movements_created} mouvement(s) de stock` : '') +
      ').'
    // Recharger pour refléter le nouvel état + le stock restitué/déduit.
    await loadOrders()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : String(err)
  } finally {
    updatingIds.value = updatingIds.value.filter((id) => id !== orderId)
  }
}

const handleDeliver = (orderId) => runStateAction(orderId, deliverOrder, 'livrée')
const handleCancel = (orderId) => runStateAction(orderId, cancelOrder, 'annulée')

onMounted(loadOrders)
</script>

<template>
  <div class="orders-page animate-fade-in">
    <!-- Header Section -->
    <header class="view-header">
      <div class="header-main">
        <div class="title-with-badge">
          <span class="badge badge--yellow">Sales</span>
          <h1>Gestion des Commandes</h1>
        </div>
        <p class="view-desc">Suivez les ventes, gérez les expéditions et les statuts de paiement.</p>
      </div>
      <div class="header-actions">
        <button class="btn-refresh" @click="loadOrders" :disabled="loading">
          <svg width="18" height="18" viewBox="0 0 16 16" fill="none" :class="{ spinning: loading }">
            <path d="M14 8A6 6 0 114.8 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <path d="M5 1l-.2 3.5L8.3 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>{{ loading ? 'Synchronisation...' : 'Actualiser' }}</span>
        </button>
      </div>
    </header>

    <!-- Metrics Row -->
    <div class="metrics-row">
      <div class="metric-item">
        <div class="metric-icon">📋</div>
        <div class="metric-info">
          <span class="metric-label">Volume Total</span>
          <span class="metric-value">{{ stats.total }}</span>
        </div>
      </div>
      <div class="metric-item">
        <div class="metric-icon metric-icon--success">✓</div>
        <div class="metric-info">
          <span class="metric-label">Paiements validés</span>
          <span class="metric-value text-success">{{ stats.paid }}</span>
        </div>
      </div>
      <div class="metric-item">
        <div class="metric-icon metric-icon--danger">✕</div>
        <div class="metric-info">
          <span class="metric-label">Annulations</span>
          <span class="metric-value text-danger">{{ stats.cancelled }}</span>
        </div>
      </div>
    </div>

    <!-- Feedback Banners -->
    <div v-if="actionMessage" class="feedback-banner feedback-banner--success">
      <span class="icon">check_circle</span>
      <span class="message">{{ actionMessage }}</span>
    </div>

    <div v-if="actionError" class="feedback-banner feedback-banner--error">
      <span class="icon">error</span>
      <span class="message">{{ actionError }}</span>
    </div>

    <!-- Orders List Integration -->
    <div class="list-container card-shadow">
      <div class="container-header">
        <h3>Registre des transactions</h3>
        <span class="hint">Affichage des 80 dernières activités</span>
      </div>
      
      <OrdersList
        :items="orders"
        :status-labels="statusLabelById"
        :status-options="statusOptions"
        :loading="loading"
        :error="error"
        :updating-ids="updatingIds"
        @reload="loadOrders"
        @update-status="handleUpdateStatus"
        @deliver-order="handleDeliver"
        @cancel-order="handleCancel"
      />
    </div>
  </div>
</template>

<style scoped>
.orders-page {
  padding: 10px;
  max-width: 1400px;
  margin: 0 auto;
}

/* Header */
.view-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 25px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}

.title-with-badge {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.badge--yellow {
  background: var(--accent);
  color: #111;
  padding: 4px 10px;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  border-radius: 4px;
  width: fit-content;
}

.view-desc {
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
  text-transform: uppercase;
  font-size: 11px;
  letter-spacing: 0.05em;
}

.btn-refresh:hover:not(:disabled) {
  background: var(--text);
  color: var(--accent);
  border-color: var(--text);
}

.spinning {
  animation: spin 1s linear infinite;
}

/* Metrics */
.metrics-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 25px;
}

.metric-item {
  background: var(--surface);
  border: 1px solid var(--border);
  padding: 18px 24px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.metric-icon {
  width: 40px;
  height: 40px;
  background: var(--bg);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.metric-icon--success { background: rgba(var(--success-rgb, 46, 204, 113), 0.1); }
.metric-icon--danger { background: rgba(var(--danger-rgb, 231, 76, 60), 0.1); }

.metric-info {
  display: flex;
  flex-direction: column;
}

.metric-label {
  font-size: 10px;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.1em;
}

.metric-value {
  font-size: 22px;
  font-weight: 800;
}

/* Banners */
.feedback-banner {
  margin-bottom: 20px;
  padding: 12px 20px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 600;
  font-size: 13px;
  border: 1px solid transparent;
}

.feedback-banner--success {
  background: rgba(var(--success-rgb, 46, 204, 113), 0.05);
  border-color: var(--success);
  color: var(--success);
}

.feedback-banner--error {
  background: rgba(var(--danger-rgb, 231, 76, 60), 0.05);
  border-color: var(--danger);
  color: var(--danger);
}

/* List Container */
.list-container {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
}

.container-header {
  padding: 20px 24px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.container-header h3 {
  font-size: 13px;
  text-transform: uppercase;
  font-weight: 800;
  letter-spacing: 0.05em;
}

.hint {
  font-size: 11px;
  color: var(--text-muted);
}

/* Utilities */
.text-success { color: var(--success); }
.text-danger { color: var(--danger); }
.card-shadow { box-shadow: 0 4px 20px rgba(0,0,0,0.05); }

@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

@media (max-width: 900px) {
  .metrics-row { grid-template-columns: 1fr; }
  .view-header { flex-direction: column; align-items: flex-start; gap: 20px; }
  .header-actions { width: 100%; }
  .btn-refresh { width: 100%; justify-content: center; }
}
</style>

