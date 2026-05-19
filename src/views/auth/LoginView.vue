<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/auth/useAuth'

const route = useRoute()
const router = useRouter()
const { login } = useAuth()

const email = ref('itu@gmail.com')
const password = ref('andreas3248**')
const loading = ref(false)
const errorMessage = ref('')

const formatError = (error) => {
  if (error?.code === 'INVALID_CREDENTIALS') {
    return 'Identifiants invalides.'
  }
  if (error?.code === 'MISSING_API_KEY') {
    return 'Cle API manquante dans .env.local.'
  }
  if (error?.code === 'MISSING_ADMIN_ENV') {
    return 'Configuration admin manquante dans .env.local.'
  }
  if (error?.code === 'MISSING_ENV') {
    return 'Configuration manquante dans .env.local.'
  }
  if (error?.code === 'TOKEN_MISSING') {
    return 'Token admin introuvable dans la reponse.'
  }
  if (error?.code === 'NETWORK_ERROR') {
    return 'Connexion impossible au Back Office.'
  }
  return error?.message || 'Erreur inconnue.'
}

const handleSubmit = async () => {
  errorMessage.value = ''
  loading.value = true

  try {
    const cleanEmail = email.value.trim()
    const cleanPassword = password.value

    if (!cleanEmail || !cleanPassword) {
      throw new Error('Email et mot de passe requis.')
    }

    await login({ email: cleanEmail, password: cleanPassword })

    const redirectTarget =
      typeof route.query.redirect === 'string'
        ? route.query.redirect
        : '/dashboard'

    router.replace(redirectTarget)
  } catch (error) {
    errorMessage.value = formatError(error)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-shell">
    <section class="login-card">
      <header class="login-header">
        <p class="login-eyebrow">PrestaShop Back Office</p>
        <h1>Connexion admin</h1>
        <p class="login-subtitle">
          Utilisez l'email et le mot de passe du Back Office.
        </p>
      </header>

      <form class="login-form" @submit.prevent="handleSubmit">
        <label class="login-field">
          <span>Email</span>
          <input
            v-model="email"
            type="email"
            autocomplete="username"
          />
        </label>

        <label class="login-field">
          <span>Mot de passe</span>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
          />
        </label>

        <p v-if="errorMessage" class="login-error">{{ errorMessage }}</p>

        <button class="login-button" type="submit" :disabled="loading">
          <span v-if="loading">Connexion...</span>
          <span v-else>Se connecter</span>
        </button>
      </form>

      <details class="login-help">
        <summary>Besoin d'aide ?</summary>
        <div class="login-help-body">
          <p>
            L'auth admin passe par <strong>/PRESTASHOP/adminps...</strong> via le proxy Vite.
            En prod, configurez le proxy Nginx pour conserver le cookie BO.
          </p>
          <p>
            La cle WebService (dans .env.local) doit avoir acces a
            <strong>employees</strong> et aux ressources utilisees (ex:
            <strong>products</strong>).
          </p>
          <p>
            Toutes les requetes sont en XML avec Basic Auth
            <strong>base64(&quot;API_KEY:&quot;)</strong>.
          </p>
        </div>
      </details>
    </section>
  </div>
</template>

<style scoped>
.login-shell {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  background: linear-gradient(160deg, #f9f7f3 0%, #fef5e8 40%, #fef9f0 100%);
}

.login-card {
  width: min(440px, 100%);
  background: var(--surface);
  border-radius: 18px;
  padding: 28px 26px 24px;
  box-shadow: var(--shadow-lg);
  border: 1px solid var(--border);
}

.login-header h1 {
  margin: 6px 0 8px;
  font-size: 28px;
}

.login-eyebrow {
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  margin: 0;
}

.login-subtitle {
  margin: 0;
  color: var(--text-secondary);
}

.login-form {
  display: grid;
  gap: 16px;
  margin-top: 18px;
}

.login-field {
  display: grid;
  gap: 8px;
  font-size: 13px;
  color: var(--text);
}

.login-field input {
  height: 42px;
  border-radius: 10px;
  border: 1px solid var(--border);
  padding: 0 12px;
  font-size: 14px;
  background: var(--surface);
  color: var(--text);
}

.login-error {
  color: var(--danger);
  font-size: 13px;
  margin: 0;
}

.login-button {
  height: 44px;
  border-radius: 12px;
  border: none;
  background: var(--accent);
  color: #111111;
  font-weight: 600;
  cursor: pointer;
}

.login-button:disabled {
  opacity: 0.65;
  cursor: wait;
}

.login-help {
  margin-top: 16px;
  font-size: 13px;
  color: var(--text-muted);
}

.login-help summary {
  cursor: pointer;
  font-weight: 600;
}

.login-help-body {
  margin-top: 12px;
  display: grid;
  gap: 8px;
}

@media (max-width: 600px) {
  .login-card {
    padding: 22px 18px;
  }
}
</style>
