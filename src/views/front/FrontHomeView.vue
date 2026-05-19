<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCustomerAuth } from '../../composables/auth/useCustomerAuth'
import { useFrontCartStore } from '../../stores/front/cart'
import { GDPR_ANONYMOUS_EMAIL } from '../../config/guestUser'
import { getFrontCustomers } from '../../services/frontoffice/customerService'

const router = useRouter()
const route = useRoute()

const { isRealCustomer, customerName, loginAsCustomer } = useCustomerAuth()
const cartStore = useFrontCartStore()

const customers = ref([])
const loading = ref(false)
const error = ref('')
const searchTerm = ref('')

const confirmOpen = ref(false)
const confirmLoading = ref(false)
const confirmError = ref('')
const pendingCustomer = ref(null)

const loadCustomers = async () => {
  loading.value = true
  error.value = ''

  try {
    const result = await getFrontCustomers({ page: 1, pageSize: 500 })
    customers.value = result.items || []
  } catch (err) {
    error.value = err?.message || 'Impossible de charger les comptes.'
  } finally {
    loading.value = false
  }
}

const isAnonymousCustomer = (customer) =>
  customer?.email?.toLowerCase() === GDPR_ANONYMOUS_EMAIL.toLowerCase()

const displayName = (customer) => {
  if (isAnonymousCustomer(customer)) return 'Utilisateur anonyme'
  const name = [customer.firstname, customer.lastname].filter(Boolean).join(' ').trim()
  if (name) return name
  if (customer.email) return customer.email.split('@')[0]
  return `Client #${customer.id || 'N/A'}`
}

const anonymousCustomer = computed(() =>
  customers.value.find((customer) => customer.active === 1 && isAnonymousCustomer(customer)) || null
)

const regularCustomers = computed(() =>
  customers.value.filter((customer) => customer.active === 1 && !isAnonymousCustomer(customer))
)

const filteredCustomers = computed(() => {
  const term = searchTerm.value.trim().toLowerCase()

  return regularCustomers.value.filter((customer) => {
    if (!term) return true
    const haystack = `${customer.firstname} ${customer.lastname} ${customer.email}`.toLowerCase()
    return haystack.includes(term)
  })
})

const handleSelect = (customer) => {
  pendingCustomer.value = customer
  confirmError.value = ''
  confirmOpen.value = true
}

const closeConfirm = () => {
  confirmOpen.value = false
  confirmError.value = ''
  pendingCustomer.value = null
}

const handleConfirm = async () => {
  if (!pendingCustomer.value) {
    return
  }

  confirmLoading.value = true
  confirmError.value = ''

  try {
    const session = await loginAsCustomer(pendingCustomer.value)
    const customerId = session?.customer?.id

    // initialize() gère le cas où le store n'est pas encore prêt (premier chargement).
    // claimForCustomer() gère le cas où le panier anonyme existait déjà (initialize
    // déjà appelée par le guard en mode anonyme → initialized=true → initialize no-op).
    await cartStore.initialize({ customerId })
    await cartStore.claimForCustomer(customerId)

    const redirectTarget =
      typeof route.query.redirect === 'string'
        ? route.query.redirect
        : '/front/products'

    router.replace(redirectTarget)
  } catch (err) {
    confirmError.value = err?.message || 'Connexion impossible.'
  } finally {
    confirmLoading.value = false
  }
}

const goToCatalog = () => {
  router.push('/front/products')
}

const requiresLogin = computed(() => {
  if (typeof route.query.redirect !== 'string') {
    return false
  }

  return route.query.redirect.startsWith('/front/checkout') ||
    route.query.redirect.startsWith('/front/orders')
})

onMounted(loadCustomers)
</script>

<template>
  <div class="front-home">
    <section class="hero">
      <div>
        <span class="hero-pill">Front Office</span>
        <h1>Selectionnez un compte</h1>
        <p>
          Choisissez un utilisateur existant pour acceder au catalogue.
        </p>
      </div>
      <div v-if="isRealCustomer" class="session-card">
        <div>
          <span class="session-label">Connecte en tant que</span>
          <strong>{{ customerName || 'Client' }}</strong>
        </div>
        <button class="btn" type="button" @click="goToCatalog">
          Aller au catalogue
        </button>
      </div>
    </section>

    <section v-if="loading" class="guest-section" aria-label="Utilisateur anonyme">
      <span class="guest-section-label">Acces rapide</span>
      <div class="skeleton-card guest-skeleton"></div>
    </section>

    <section v-else-if="anonymousCustomer" class="guest-section" aria-label="Utilisateur anonyme">
      <span class="guest-section-label">Acces rapide</span>
      <article class="customer-card guest-card">
        <div class="customer-info">
          <div class="avatar guest-avatar">AN</div>
          <div>
            <h3>{{ displayName(anonymousCustomer) }}</h3>
            <p class="guest-email">{{ anonymousCustomer.email }}</p>
            <p class="guest-note">
              Parcourir le catalogue et remplir le panier, puis se connecter pour valider la commande.
            </p>
          </div>
        </div>
        <button class="btn guest-btn" type="button" @click="handleSelect(anonymousCustomer)">
          Continuer en anonyme
        </button>
      </article>
    </section>

    <section class="toolbar">
      <input
        v-model="searchTerm"
        type="search"
        placeholder="Rechercher un client"
        aria-label="Recherche client"
      />
      <button class="btn ghost" type="button" @click="loadCustomers" :disabled="loading">
        Recharger
      </button>
    </section>

    <p v-if="requiresLogin" class="info-banner">
      Connectez-vous avec un email existant pour finaliser la commande.
    </p>

    <p v-if="error" class="error-banner">{{ error }}</p>

    <div v-if="loading" class="grid skeleton-grid">
      <div v-for="n in 6" :key="n" class="skeleton-card"></div>
    </div>

    <div v-else class="grid">
      <article
        v-for="customer in filteredCustomers"
        :key="customer.id"
        class="customer-card"
      >
        <div class="customer-info">
          <div class="avatar">{{ displayName(customer).slice(0, 2).toUpperCase() }}</div>
          <div>
            <h3>{{ displayName(customer) }}</h3>
            <p>{{ customer.email }}</p>
          </div>
        </div>
        <button class="btn" type="button" @click="handleSelect(customer)">
          Se connecter
        </button>
      </article>
    </div>

    <div
      v-if="!loading && !filteredCustomers.length && (searchTerm.trim() || !anonymousCustomer)"
      class="empty-state"
    >
      <p v-if="searchTerm.trim()">Aucun client ne correspond a votre recherche.</p>
      <p v-else>Aucun compte actif trouve.</p>
    </div>

    <div v-if="confirmOpen" class="modal-backdrop" @click.self="closeConfirm">
      <div class="modal">
        <h3>Confirmer la connexion</h3>
        <p>
          Vous allez vous connecter en tant que
          <strong>{{ displayName(pendingCustomer || {}) }}</strong>.
        </p>
        <p v-if="confirmError" class="error-banner">{{ confirmError }}</p>
        <div class="modal-actions">
          <button class="btn ghost" type="button" @click="closeConfirm" :disabled="confirmLoading">
            Annuler
          </button>
          <button class="btn" type="button" @click="handleConfirm" :disabled="confirmLoading">
            {{ confirmLoading ? 'Connexion...' : 'Confirmer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.front-home {
  padding: 30px clamp(20px, 5vw, 48px) 60px;
  display: grid;
  gap: 24px;
}

.hero {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--front-border);
  padding-bottom: 18px;
}

.hero-pill {
  width: fit-content;
  padding: 6px 10px;
  background: transparent;
  color: var(--front-text);
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.18em;
  font-weight: 600;
}

.session-card {
  display: grid;
  gap: 8px;
  padding: 14px 18px;
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  background: var(--front-surface);
  min-width: 220px;
  border-left: 3px solid var(--front-accent);
}

.session-label {
  font-size: 11px;
  color: var(--front-muted);
  text-transform: uppercase;
  letter-spacing: 0.16em;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  background: var(--front-surface);
  border-radius: var(--front-radius);
  padding: 14px 16px;
  border: 1px solid var(--front-border);
}

.toolbar input {
  border: 1px solid var(--front-border);
  border-radius: var(--front-radius);
  padding: 8px 14px;
  min-width: 240px;
  background: var(--front-surface);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 18px;
}

.customer-card {
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  background: var(--front-surface);
  padding: 16px;
  display: grid;
  gap: 12px;
  box-shadow: none;
}

.customer-info {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  align-items: center;
}

.customer-info h3 {
  font-size: 16px;
}

.customer-info p {
  font-size: 12px;
  color: var(--front-muted);
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--front-radius);
  background: transparent;
  border: 1px solid var(--front-border);
  color: var(--front-text);
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 12px;
}

.btn {
  border-radius: var(--front-radius);
  padding: 10px 18px;
  background: var(--front-accent);
  color: #111111;
  font-weight: 600;
  border: none;
  width: fit-content;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  font-size: 11px;
}

.btn.ghost {
  background: transparent;
  border: 1px solid var(--front-border);
  color: var(--front-text);
}

.info-banner {
  padding: 10px 12px;
  border-radius: var(--front-radius);
  background: rgba(246, 194, 26, 0.15);
  color: #8a4a0a;
  font-size: 12px;
  border: 1px solid rgba(246, 194, 26, 0.3);
}

.guest-section {
  display: grid;
  gap: 12px;
  padding: 16px 18px;
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  background: var(--front-surface);
}

.guest-section-label {
  font-size: 11px;
  color: var(--front-text);
  text-transform: uppercase;
  letter-spacing: 0.18em;
  font-weight: 600;
}

.guest-card {
  gap: 14px;
  border-color: var(--front-border);
  box-shadow: none;
}

.guest-avatar {
  background: transparent;
}

.guest-email {
  font-size: 12px;
  color: var(--front-muted);
}

.guest-btn {
  width: fit-content;
}

.guest-skeleton {
  height: 120px;
}

.guest-features {
  display: grid;
  gap: 6px;
  padding-left: 16px;
  font-size: 12px;
  color: var(--front-muted);
  margin: 0;
}

.guest-note {
  font-size: 12px;
  color: var(--front-muted);
  margin: 0;
}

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

.skeleton-grid {
  min-height: 240px;
}

.skeleton-card {
  height: 180px;
  border-radius: var(--front-radius);
  background: linear-gradient(120deg, #f3efe8 0%, #faf7f2 50%, #f3efe8 100%);
  background-size: 200% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.4);
  display: grid;
  place-items: center;
  padding: 20px;
  z-index: 40;
}

.modal {
  width: min(420px, 100%);
  background: var(--front-surface);
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  padding: 20px;
  display: grid;
  gap: 12px;
  box-shadow: none;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}

@media (max-width: 768px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar input {
    width: 100%;
    min-width: 0;
  }
}
</style>
