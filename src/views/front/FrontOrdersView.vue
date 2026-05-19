<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCustomerAuth } from '../../composables/auth/useCustomerAuth'
import { getCustomerOrders, getOrderStateMap } from '../../services/frontoffice/orderService'

const router = useRouter()
const { customerId } = useCustomerAuth()

const orders = ref([])
const stateMap = ref({})
const loading = ref(false)
const error = ref('')

const PAGE_SIZE = 20
const currentPage = ref(1)
const hasMore = ref(false)

const formatPrice = (value) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(Number(value || 0))

const formatDate = (dateStr) => {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(d)
}

const loadOrders = async (page = 1) => {
  loading.value = true
  error.value = ''
  try {
    const [list, states] = await Promise.all([
      getCustomerOrders(customerId.value, { page, pageSize: PAGE_SIZE }),
      getOrderStateMap(),
    ])
    orders.value = list
    stateMap.value = states
    currentPage.value = page
    hasMore.value = list.length === PAGE_SIZE
  } catch (err) {
    error.value = err?.message || 'Impossible de charger les commandes.'
  } finally {
    loading.value = false
  }
}

onMounted(() => loadOrders(1))
</script>

<template>
  <div class="orders">
    <header class="orders-header">
      <div>
        <h1>Mes commandes</h1>
        <p>Suivez l'état de vos achats.</p>
      </div>
      <button class="btn ghost" type="button" @click="router.push('/front/products')">
        Retour au catalogue
      </button>
    </header>

    <p v-if="error" class="error-banner">{{ error }}</p>

    <div v-if="loading" class="skeleton">Chargement...</div>

    <div v-else-if="!orders.length && currentPage === 1" class="empty-state">
      <p>Aucune commande trouvée.</p>
    </div>

    <div v-else class="orders-grid">
      <article
        v-for="order in orders"
        :key="order.id"
        class="order-card"
        @click="router.push(`/front/orders/${order.id}`)"
      >
        <div class="order-left">
          <div class="order-ids">
            <span class="order-ref">{{ order.reference || `#${order.id}` }}</span>
            <span class="order-id-sub">ID {{ order.id }}</span>
          </div>
          <p class="order-date">{{ formatDate(order.dateAdd) }}</p>
          <span class="order-state-badge">
            {{ stateMap[order.currentState] || `État ${order.currentState}` }}
          </span>
        </div>
        <div class="order-right">
          <span class="order-total">{{ formatPrice(order.totalPaid) }}</span>
          <button class="btn ghost small" type="button" @click.stop="router.push(`/front/orders/${order.id}`)">
            Détails →
          </button>
        </div>
      </article>
    </div>

    <!-- Pagination -->
    <div v-if="!loading" class="pagination">
      <button
        class="page-btn"
        type="button"
        :disabled="currentPage <= 1"
        @click="loadOrders(currentPage - 1)"
      >
        ← Précédent
      </button>
      <span class="page-label">Page {{ currentPage }}</span>
      <button
        class="page-btn"
        type="button"
        :disabled="!hasMore"
        @click="loadOrders(currentPage + 1)"
      >
        Suivant →
      </button>
    </div>
  </div>
</template>

<style scoped>
.orders {
  padding: 30px clamp(20px, 5vw, 48px) 60px;
  display: grid;
  gap: 20px;
}

.orders-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.orders-header p { color: var(--front-muted); }

.orders-grid { display: grid; gap: 12px; }

.order-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 18px 20px;
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  background: var(--front-surface);
  cursor: pointer;
  transition: box-shadow 160ms ease, border-color 160ms ease;
}

.order-card:hover {
  border-color: var(--front-text);
  box-shadow: none;
}

.order-left { display: grid; gap: 6px; }

.order-ids { display: flex; align-items: baseline; gap: 8px; }

.order-ref {
  font-weight: 700;
  font-size: 15px;
  color: var(--front-text);
}

.order-id-sub {
  font-size: 11px;
  color: var(--front-muted);
}

.order-date { font-size: 12px; color: var(--front-muted); }

.order-state-badge {
  display: inline-block;
  padding: 4px 8px;
  border-radius: var(--front-radius);
  font-size: 10px;
  font-weight: 600;
  background: rgba(181, 83, 47, 0.12);
  color: var(--front-accent);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  width: fit-content;
}

.order-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.order-total {
  font-size: 16px;
  font-weight: 700;
  color: var(--front-text);
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding-top: 8px;
}

.page-btn {
  padding: 8px 16px;
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  background: var(--front-surface);
  font-size: 13px;
  cursor: pointer;
}

.page-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.page-label { font-size: 13px; color: var(--front-muted); }

.btn {
  border-radius: var(--front-radius);
  padding: 8px 16px;
  background: var(--front-accent);
  color: #111111;
  font-weight: 600;
  border: none;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.btn.ghost {
  background: transparent;
  border: 1px solid var(--front-border);
  color: var(--front-text);
}

.btn.small { padding: 6px 12px; font-size: 12px; }

.error-banner {
  padding: 10px 12px;
  border-radius: var(--front-radius);
  background: rgba(240, 107, 107, 0.15);
  color: #c53030;
  font-size: 12px;
  border: 1px solid rgba(240, 107, 107, 0.3);
}

.empty-state {
  padding: 40px;
  text-align: center;
  border-radius: var(--front-radius);
  border: 1px dashed var(--front-border);
  background: var(--front-surface);
}

.skeleton {
  padding: 24px;
  text-align: center;
  color: var(--front-muted);
}
</style>
