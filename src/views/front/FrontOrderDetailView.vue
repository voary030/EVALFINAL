<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getOrderById,
  getOrderDetails,
  getOrderHistories,
  getOrderStateMap,
} from '../../services/frontoffice/orderService'

const route = useRoute()
const router = useRouter()

const order = ref(null)
const details = ref([])
const histories = ref([])
const stateMap = ref({})
const loading = ref(false)
const error = ref('')

const total = computed(() => {
  return details.value.reduce((sum, item) => sum + Number(item.total || 0), 0)
})

const formatPrice = (price) => {
  const value = Number(price || 0)
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(value)
}

const loadOrder = async () => {
  const orderId = route.params.id
  if (!orderId) {
    return
  }

  loading.value = true
  error.value = ''
  try {
    const [orderData, detailData, historyData, states] = await Promise.all([
      getOrderById(orderId),
      getOrderDetails(orderId),
      getOrderHistories(orderId),
      getOrderStateMap(),
    ])

    order.value = orderData
    details.value = detailData
    histories.value = historyData
    stateMap.value = states
  } catch (err) {
    error.value = err?.message || 'Impossible de charger la commande.'
  } finally {
    loading.value = false
  }
}

onMounted(loadOrder)
</script>

<template>
  <div class="order-detail">
    <header class="detail-header">
      <div>
        <h1>{{ order?.reference || `Commande #${route.params.id}` }}</h1>
        <p class="detail-sub">
          ID {{ route.params.id }}
          · {{ stateMap[order?.currentState] || `État ${order?.currentState}` }}
        </p>
      </div>
      <button class="btn ghost" type="button" @click="router.push('/front/orders')">
        ← Retour
      </button>
    </header>

    <p v-if="error" class="error-banner">{{ error }}</p>
    <div v-else-if="loading" class="skeleton">Chargement...</div>

    <div v-else class="detail-grid">
      <section class="detail-card">
        <h3>Produits</h3>
        <div v-for="item in details" :key="item.id" class="detail-item">
          <div>
            <strong>{{ item.name }}</strong>
            <p>Qt: {{ item.quantity }}</p>
          </div>
          <span>{{ formatPrice(item.total) }}</span>
        </div>
        <div class="detail-total">
          <span>Total</span>
          <span>{{ formatPrice(total) }}</span>
        </div>
      </section>

      <section class="detail-card">
        <h3>Historique</h3>
        <div v-for="history in histories" :key="history.id" class="history-row">
          <span>{{ history.dateAdd }}</span>
          <span>{{ stateMap[history.stateId] || history.stateId }}</span>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.order-detail {
  padding: 30px clamp(20px, 5vw, 48px) 60px;
  display: grid;
  gap: 20px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.detail-sub {
  color: var(--front-muted);
  font-size: 13px;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 20px;
}

.detail-card {
  background: var(--front-surface);
  border: 1px solid var(--front-border);
  border-radius: var(--front-radius);
  padding: 16px;
  display: grid;
  gap: 10px;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--front-border);
}

.detail-total {
  display: flex;
  justify-content: space-between;
  font-weight: 700;
}

.history-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--front-muted);
  padding: 6px 0;
  border-bottom: 1px dashed var(--front-border);
}

.btn {
  border-radius: var(--front-radius);
  padding: 8px 16px;
  background: var(--front-accent);
  color: #111111;
  font-weight: 600;
  border: none;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 11px;
}

.btn.ghost {
  background: transparent;
  border: 1px solid var(--front-border);
  color: var(--front-text);
}

.error-banner {
  padding: 10px 12px;
  border-radius: var(--front-radius);
  background: rgba(240, 107, 107, 0.15);
  color: #c53030;
  font-size: 12px;
}

@media (max-width: 960px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
