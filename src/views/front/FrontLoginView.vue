<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCustomerAuth } from '../../composables/auth/useCustomerAuth'
import { useFrontCartStore } from '../../stores/front/cart'

const route = useRoute()
const router = useRouter()
const { loginByEmail } = useCustomerAuth()
const cartStore = useFrontCartStore()

const email = ref('')
const loading = ref(false)
const errorMessage = ref('')

const formatError = (error) => {
  if (error?.code === 'CUSTOMER_NOT_FOUND') {
    return 'Client introuvable.'
  }
  if (error?.code === 'CUSTOMER_INACTIVE') {
    return 'Compte client inactif.'
  }
  if (error?.code === 'GUEST_NOT_ALLOWED') {
    return 'Compte anonyme non autorise pour la validation.'
  }
  if (error?.code === 'MISSING_API_KEY') {
    return 'Cle API manquante dans .env.local.'
  }
  if (error?.code === 'MISSING_ENV') {
    return 'Configuration manquante dans .env.local.'
  }
  if (error?.code === 'NETWORK_ERROR') {
    return 'Connexion impossible a l API.'
  }
  if (error?.code === 'MISSING_FIELDS') {
    return 'Email requis.'
  }
  return error?.message || 'Erreur inconnue.'
}

const handleSubmit = async () => {
  errorMessage.value = ''
  loading.value = true

  try {
    const cleanEmail = email.value.trim()

    const session = await loginByEmail({ email: cleanEmail })
    const customerId = session?.customer?.id

    // initialize() : prend en charge un démarrage à froid (store non initialisé).
    // claimForCustomer() : associe le panier anonyme existant au client connecté,
    // même si initialize() avait déjà été appelée anonymement par le guard.
    await cartStore.initialize({ customerId })
    await cartStore.claimForCustomer(customerId)

    const redirectTarget =
      typeof route.query.redirect === 'string'
        ? route.query.redirect
        : '/front/products'

    router.replace(redirectTarget)
  } catch (error) {
    errorMessage.value = formatError(error)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="atelier-login-page">
    <div class="technical-grid"></div>
    
    <section class="atelier-card">
      <header class="card-header">
        <span class="status-indicator">IDENTIFICATION_PROCESS</span>
        <h2>SECURE_ACCESS</h2>
      </header>

      <div class="card-body">
        <div class="body-intro">
          <span class="pill">ESPACE CLIENT</span>
          <h1>Bienvenue dans votre atelier</h1>
        </div>

        <form class="atelier-form" @submit.prevent="handleSubmit">
          <div class="field-group">
            <label>MOD[EMAIL]</label>
            <input 
              v-model="email" 
              type="email" 
              placeholder="CLIENT@DOMAIN.TLD" 
              spellcheck="false"
              required
            />
          </div>

          <div v-if="errorMessage" class="error-box">
            <span class="error-label">ALERT_ERROR:</span>
            <p>{{ errorMessage.toUpperCase() }}</p>
          </div>

          <button class="atelier-btn" type="submit" :disabled="loading">
            <span v-if="loading">INITIALIZING_SESSION...</span>
            <span v-else>ACCESS_GRANTED_ONLY</span>
          </button>
        </form>

        <footer class="body-footer">
          <p>Le login recherche un client actif correspondant a l email fourni.</p>
        </footer>
      </div>
    </section>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');

.atelier-login-page {
  --yellow: #FFD700;
  --black: #000000;
  --off-white: #f5f5f5;
  --grid-dot: rgba(0, 0, 0, 0.1);

  min-height: calc(100vh - 160px);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background-color: var(--off-white);
  font-family: 'JetBrains Mono', monospace;
  padding: 40px 20px 60px;
  overflow: hidden;
}

/* Grille technique en fond */
.technical-grid {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
  background-size: 30px 30px;
  pointer-events: none;
  z-index: 0;
}

.atelier-card {
  position: relative;
  width: min(480px, 100%);
  background: white;
  border: 6px solid var(--black);
  box-shadow: 12px 12px 0px var(--black);
  z-index: 1;
}

.card-header {
  background: var(--yellow);
  border-bottom: 6px solid var(--black);
  padding: 12px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header h2 {
  font-size: 1.2rem;
  font-weight: 900;
  margin: 0;
  color: var(--black);
}

.status-indicator {
  font-size: 10px;
  font-weight: 700;
  background: var(--black);
  color: var(--yellow);
  padding: 2px 6px;
}

.card-body {
  padding: 40px;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.body-intro {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pill {
  font-size: 12px;
  font-weight: 700;
  color: var(--black);
  opacity: 0.8;
  letter-spacing: 1px;
}

h1 {
  font-size: 24px;
  font-weight: 800;
  text-transform: uppercase;
  margin: 0;
  line-height: 1.1;
  color: var(--black);
}

.atelier-form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

label {
  font-size: 11px;
  font-variant: small-caps;
  font-weight: 900;
  color: var(--black);
  letter-spacing: 2px;
}

input {
  width: 100%;
  height: 60px;
  border: 4px solid var(--black);
  background: var(--off-white);
  padding: 0 16px;
  font-family: inherit;
  font-size: 16px;
  font-weight: 700;
  color: var(--black);
  transition: all 0.2s ease;
  outline: none;
}

input:focus {
  background: white;
  box-shadow: 4px 4px 0px var(--yellow);
}

.error-box {
  background: var(--black);
  color: var(--yellow);
  padding: 16px;
  border-left: 8px solid var(--yellow);
}

.error-label {
  font-size: 10px;
  font-weight: 900;
  display: block;
  margin-bottom: 4px;
}

.error-box p {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
}

.atelier-btn {
  width: 100%;
  height: 64px;
  background: var(--yellow);
  border: 4px solid var(--black);
  color: var(--black);
  font-family: inherit;
  font-weight: 900;
  font-size: 16px;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: 8px 8px 0px var(--black);
  transition: transform 0.1s ease, box-shadow 0.1s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.atelier-btn:hover:not(:disabled) {
  transform: translate(-2px, -2px);
  box-shadow: 10px 10px 0px var(--black);
}

.atelier-btn:active:not(:disabled) {
  transform: translate(2px, 2px);
  box-shadow: 4px 4px 0px var(--black);
}

.atelier-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  filter: grayscale(1);
}

.body-footer {
  border-top: 2px dashed #ccc;
  padding-top: 16px;
}

.body-footer p {
  font-size: 12px;
  color: #666;
  margin: 0;
  line-height: 1.4;
}
</style>
