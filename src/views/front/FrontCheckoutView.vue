<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCustomerAuth } from '../../composables/auth/useCustomerAuth'
import { useCart } from '../../composables/front/useCart'
import { createAddress, getCustomerAddresses } from '../../services/frontoffice/addressService'
import { placeOrder } from '../../services/frontoffice/orderService'
import { useFrontCartStore } from '../../stores/front/cart'

const router = useRouter()
const { customerId, customerName, customerSecureKey } = useCustomerAuth()
const { items, subtotal, cartId, hydrate, syncCart, setAddressId } = useCart()

const addresses = ref([])
const selectedAddressId = ref('')
const loading = ref(false)
const addressError = ref('')
const orderError = ref('')

// Modal de confirmation
const showConfirm = ref(false)

const addressForm = ref({
  alias: 'Adresse principale',
  firstname: '',
  lastname: '',
  address1: '',
  postcode: '',
  city: '',
  phone: '',
})
const formErrors = ref({})

const total = computed(() => subtotal.value)

const formatPrice = (price) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(Number(price || 0))

// ── Adresses ──────────────────────────────────────────────────────────────
const loadAddresses = async () => {
  addressError.value = ''
  loading.value = true
  try {
    const list = await getCustomerAddresses(customerId.value)
    addresses.value = list
    if (!selectedAddressId.value && list.length) {
      selectedAddressId.value = list[0].id
      setAddressId(list[0].id)
    }
  } catch (error) {
    addressError.value = error?.message || 'Impossible de charger les adresses.'
  } finally {
    loading.value = false
  }
}

const validateAddressForm = () => {
  const errors = {}
  if (!addressForm.value.lastname?.trim()) errors.lastname = 'Nom requis'
  if (!addressForm.value.firstname?.trim()) errors.firstname = 'Prénom requis'
  if (!addressForm.value.address1?.trim()) errors.address1 = 'Adresse requise'
  if (!addressForm.value.postcode?.trim()) errors.postcode = 'Code postal requis'
  if (!addressForm.value.city?.trim()) errors.city = 'Ville requise'
  formErrors.value = errors
  return Object.keys(errors).length === 0
}

const handleCreateAddress = async () => {
  if (!validateAddressForm()) return
  addressError.value = ''
  loading.value = true
  try {
    const created = await createAddress({
      customerId: customerId.value,
      ...addressForm.value,
    })
    if (created) {
      addresses.value = [created, ...addresses.value]
      selectedAddressId.value = created.id
      setAddressId(created.id)
      // Réinitialiser le formulaire
      addressForm.value = { alias: 'Adresse principale', firstname: '', lastname: '', address1: '', postcode: '', city: '', phone: '' }
      formErrors.value = {}
    }
  } catch (error) {
    addressError.value = error?.message || 'Création adresse impossible.'
  } finally {
    loading.value = false
  }
}

// ── Commande ──────────────────────────────────────────────────────────────

// Ouvre la modal de confirmation — protège le double-clic
const requestConfirm = () => {
  if (loading.value) return
  orderError.value = ''
  if (!items.value.length) { orderError.value = 'Panier vide.'; return }
  if (!selectedAddressId.value) { orderError.value = 'Sélectionnez une adresse.'; return }
  showConfirm.value = true
}

const cancelConfirm = () => { showConfirm.value = false }

const handlePlaceOrder = async () => {
  showConfirm.value = false
  // Anti double-clic : le flag loading bloque tout nouvel appel
  if (loading.value) return
  loading.value = true
  orderError.value = ''

  try {
    const cartResponse = await syncCart({
      customer: { id: customerId.value },
      addressId: selectedAddressId.value,
    })

    const orderId = await placeOrder({
      cartId: cartResponse?.id || cartId.value,
      customer: { id: customerId.value, secureKey: customerSecureKey.value },
      addressId: selectedAddressId.value,
      items: items.value,
    })

    const cartStore = useFrontCartStore()
    cartStore.onOrderPlaced()
    router.push(`/front/orders/${orderId}`)
  } catch (error) {
    orderError.value = error?.message || 'Validation commande impossible.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  hydrate()
  loadAddresses()
})
</script>

<template>
  <div class="checkout">
    <header class="checkout-header">
      <div>
        <h1>Validation commande</h1>
        <p>Bonjour {{ customerName || 'client' }}, confirmez votre commande.</p>
      </div>
      <button class="btn ghost" type="button" @click="router.push('/front/cart')">
        ← Retour au panier
      </button>
    </header>

    <div class="checkout-grid">
      <!-- Colonne adresse -->
      <section class="checkout-card">
        <h3>Adresse de livraison</h3>
        <p class="muted">Sélectionnez une adresse existante ou ajoutez-en une.</p>

        <div v-if="addressError" class="error-banner">{{ addressError }}</div>

        <div v-if="addresses.length" class="address-list">
          <label
            v-for="addr in addresses"
            :key="addr.id"
            class="address-item"
            :class="{ selected: selectedAddressId === addr.id }"
          >
            <input
              type="radio"
              name="address"
              :value="addr.id"
              v-model="selectedAddressId"
              @change="setAddressId(addr.id)"
            />
            <div>
              <strong>{{ addr.alias || 'Adresse' }}</strong>
              <p>{{ addr.firstname }} {{ addr.lastname }}</p>
              <p>{{ addr.address1 }}, {{ addr.postcode }} {{ addr.city }}</p>
            </div>
          </label>
        </div>

        <details class="address-form-toggle">
          <summary>Ajouter une nouvelle adresse</summary>
          <div class="address-form">
            <div class="form-grid">
              <div class="field" :class="{ 'field--error': formErrors.alias === undefined ? false : false }">
                <label>Alias</label>
                <input v-model="addressForm.alias" type="text" placeholder="Ex: Domicile" />
              </div>
              <div class="field" :class="{ 'field--error': formErrors.firstname }">
                <label>Prénom <span class="req">*</span></label>
                <input v-model="addressForm.firstname" type="text" placeholder="Prénom" />
                <span v-if="formErrors.firstname" class="field-error">{{ formErrors.firstname }}</span>
              </div>
              <div class="field" :class="{ 'field--error': formErrors.lastname }">
                <label>Nom <span class="req">*</span></label>
                <input v-model="addressForm.lastname" type="text" placeholder="Nom" />
                <span v-if="formErrors.lastname" class="field-error">{{ formErrors.lastname }}</span>
              </div>
              <div class="field field--full" :class="{ 'field--error': formErrors.address1 }">
                <label>Adresse <span class="req">*</span></label>
                <input v-model="addressForm.address1" type="text" placeholder="Numéro et rue" />
                <span v-if="formErrors.address1" class="field-error">{{ formErrors.address1 }}</span>
              </div>
              <div class="field" :class="{ 'field--error': formErrors.postcode }">
                <label>Code postal <span class="req">*</span></label>
                <input v-model="addressForm.postcode" type="text" placeholder="Code postal" />
                <span v-if="formErrors.postcode" class="field-error">{{ formErrors.postcode }}</span>
              </div>
              <div class="field" :class="{ 'field--error': formErrors.city }">
                <label>Ville <span class="req">*</span></label>
                <input v-model="addressForm.city" type="text" placeholder="Ville" />
                <span v-if="formErrors.city" class="field-error">{{ formErrors.city }}</span>
              </div>
              <div class="field">
                <label>Téléphone</label>
                <input v-model="addressForm.phone" type="tel" placeholder="Téléphone" />
              </div>
            </div>
            <button class="btn ghost" type="button" @click="handleCreateAddress" :disabled="loading">
              Enregistrer l'adresse
            </button>
          </div>
        </details>
      </section>

      <!-- Colonne récapitulatif & paiement -->
      <section class="checkout-card">
        <h3>Mode de paiement</h3>
        <div class="payment-option">
          <div>
            <strong>Paiement à la livraison</strong>
            <p class="muted">Vous réglez le livreur à la réception.</p>
          </div>
          <span class="badge">Sélectionné</span>
        </div>

        <h3>Récapitulatif</h3>

        <div class="order-lines">
          <div v-for="item in items" :key="item.key" class="order-line">
            <span>{{ item.name }}<em v-if="item.variantLabel"> — {{ item.variantLabel }}</em></span>
            <span>{{ item.quantity }} × {{ formatPrice(item.price) }}</span>
          </div>
        </div>

        <div class="summary-row">
          <span>Sous-total</span>
          <span>{{ formatPrice(subtotal) }}</span>
        </div>
        <div class="summary-row">
          <span>Livraison</span>
          <span>Gratuit</span>
        </div>
        <div class="summary-total">
          <span>Total</span>
          <span>{{ formatPrice(total) }}</span>
        </div>

        <p v-if="orderError" class="error-banner">{{ orderError }}</p>

        <button
          class="btn btn--order"
          type="button"
          :disabled="loading || !items.length || !selectedAddressId"
          @click="requestConfirm"
        >
          {{ loading ? 'Traitement...' : 'Valider la commande' }}
        </button>
      </section>
    </div>

    <!-- Modal de confirmation -->
    <Teleport to="body">
      <div v-if="showConfirm" class="modal-overlay" @click.self="cancelConfirm">
        <div class="modal">
          <h3>Confirmer la commande</h3>
          <p>Vous êtes sur le point de passer une commande de <strong>{{ formatPrice(total) }}</strong> en paiement à la livraison.</p>
          <p class="muted">Cette action est définitive.</p>
          <div class="modal-actions">
            <button class="btn ghost" type="button" @click="cancelConfirm">Annuler</button>
            <button class="btn" type="button" @click="handlePlaceOrder">Confirmer</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.checkout {
  padding: 30px clamp(20px, 5vw, 48px) 60px;
  display: grid;
  gap: 20px;
}

.checkout-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.checkout-header p { color: var(--front-muted); }

.checkout-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 20px;
}

.checkout-card {
  background: var(--front-surface);
  border: 1px solid var(--front-border);
  border-radius: var(--front-radius);
  padding: 20px;
  display: grid;
  gap: 16px;
  align-content: start;
}

.muted { color: var(--front-muted); font-size: 12px; }

/* ── Adresses ── */
.address-list { display: grid; gap: 10px; }

.address-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 12px;
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  cursor: pointer;
  transition: border-color 150ms ease;
}

.address-item.selected { border-color: var(--front-accent); }
.address-item p { font-size: 12px; color: var(--front-muted); margin: 2px 0 0; }

.address-form-toggle summary {
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  color: var(--front-accent);
  margin-top: 4px;
}

.address-form { display: grid; gap: 12px; padding-top: 12px; }

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.field { display: grid; gap: 4px; }
.field--full { grid-column: 1 / -1; }
.field label { font-size: 11px; color: var(--front-muted); text-transform: uppercase; letter-spacing: 0.07em; }
.field input {
  border: 1px solid var(--front-border);
  border-radius: var(--front-radius);
  padding: 8px 10px;
  background: var(--front-surface);
  font-size: 13px;
}
.field--error input { border-color: #c53030; }
.field-error { font-size: 11px; color: #c53030; }
.req { color: #c53030; }

/* ── Paiement & récapitulatif ── */
.payment-option {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
}

.badge {
  background: rgba(181, 83, 47, 0.12);
  color: var(--front-accent);
  padding: 4px 10px;
  border-radius: var(--front-radius);
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.order-lines { display: grid; gap: 6px; }

.order-line {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--front-muted);
  gap: 8px;
}

.order-line em { font-style: normal; opacity: 0.75; }

.summary-row, .summary-total {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}

.summary-total {
  font-weight: 700;
  border-top: 1px dashed var(--front-border);
  padding-top: 10px;
  font-size: 15px;
}

.btn {
  border-radius: var(--front-radius);
  padding: 10px 18px;
  background: var(--front-accent);
  color: #111111;
  font-weight: 600;
  font-size: 13px;
  border: none;
  cursor: pointer;
  transition: opacity 150ms ease;
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.btn:disabled { opacity: 0.45; cursor: not-allowed; }

.btn.ghost {
  background: transparent;
  border: 1px solid var(--front-border);
  color: var(--front-text);
}

.btn--order {
  width: 100%;
  padding: 14px;
  font-size: 13px;
  box-shadow: none;
}

.error-banner {
  padding: 10px 12px;
  border-radius: var(--front-radius);
  background: rgba(240, 107, 107, 0.15);
  color: #c53030;
  font-size: 12px;
  border: 1px solid rgba(240, 107, 107, 0.3);
}

/* ── Modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: grid;
  place-items: center;
  z-index: 100;
  backdrop-filter: blur(4px);
}

.modal {
  background: var(--front-surface);
  border-radius: var(--front-radius);
  border: 1px solid var(--front-border);
  padding: 28px;
  max-width: 420px;
  width: 90%;
  display: grid;
  gap: 14px;
  box-shadow: none;
}

.modal h3 { font-size: 17px; font-weight: 700; }
.modal p { font-size: 14px; color: var(--front-text); }
.modal .muted { color: var(--front-muted); }

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

@media (max-width: 960px) {
  .checkout-grid { grid-template-columns: 1fr; }
}
</style>
