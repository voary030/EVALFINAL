<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCart } from '../../composables/front/useCart'
import { computePriceHt } from '../../services/frontoffice/taxService'

const router = useRouter()
const { items, subtotal, hydrate, updateQuantity, removeItem, clearCart } = useCart()

const subtotalTtc = computed(() =>
  items.value.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0)
)
const subtotalHt = computed(() =>
  items.value.reduce((sum, item) => {
    const unitHt = computePriceHt(item.price, item.taxRate || 0)
    return sum + unitHt * item.quantity
  }, 0)
)
const total = computed(() => subtotalTtc.value)

const formatPrice = (price) => {
  const value = Number(price || 0)
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(value)
}

const handleCheckout = () => {
  router.push('/front/checkout')
}

onMounted(() => {
  hydrate()
})
</script>

<template>
  <div class="atelier-cart">
    <header class="cart-header">
      <div class="identity">
        <h1 class="glitch-text" data-text="ATELIER SHOPPING BAG">ATELIER SHOPPING BAG</h1>
        <p class="tagline">// ORDER DRAFT - VERIFICATION REQUIRED</p>
      </div>
      <button 
        class="btn-discard-all" 
        type="button" 
        @click="clearCart({ deleteRemote: true })" 
        :disabled="!items.length"
      >
        [ PURGE ALL ]
      </button>
    </header>

    <div v-if="!items.length" class="empty-state">
      <div class="empty-icon">∅</div>
      <p class="empty-text">BAG IS EMPTY. NO DATA REGISTERED.</p>
      <button class="btn-catalog" type="button" @click="router.push('/front/products')">
        GO TO TECHNICAL CATALOG
      </button>
    </div>

    <div v-else class="cart-layout">
      <div class="cart-items-list">
        <article v-for="item in items" :key="item.key" class="item-row">
          <div class="item-visual">
            <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.name" />
            <div v-else class="img-placeholder">N/A</div>
          </div>
          
          <div class="item-content">
            <div class="item-main">
              <h3 class="item-name">{{ item.name }}</h3>
              <p class="item-ref">REF: {{ item.variantLabel || item.reference }}</p>
            </div>

            <div class="item-controls">
              <div class="industrial-qty">
                <button type="button" class="qty-btn" @click="updateQuantity(item.key, item.quantity - 1)">-</button>
                <input
                  type="number"
                  min="1"
                  class="qty-input"
                  :value="item.quantity"
                  @input="updateQuantity(item.key, $event.target.value)"
                />
                <button type="button" class="qty-btn" @click="updateQuantity(item.key, item.quantity + 1)">+</button>
              </div>
              <button class="btn-discard" type="button" @click="removeItem(item.key)">
                DISCARD
              </button>
            </div>
          </div>

          <div class="item-pricing">
            <span class="price-ttc">{{ formatPrice(Number(item.price) * item.quantity) }}</span>
            <span class="price-ht">HT: {{ formatPrice(computePriceHt(item.price, item.taxRate || 0) * item.quantity) }}</span>
          </div>
        </article>
      </div>

      <aside class="cart-summary-block">
        <h2 class="summary-title">SUMMARY</h2>
        
        <div class="summary-data">
          <div class="data-line">
            <span>SUBTOTAL TTC</span>
            <span class="mono">{{ formatPrice(subtotalTtc) }}</span>
          </div>
          <div class="data-line">
            <span>SUBTOTAL HT</span>
            <span class="mono">{{ formatPrice(subtotalHt) }}</span>
          </div>
          <div class="data-line">
            <span>SHIPPING</span>
            <span class="mono">{{ formatPrice(0) }}</span>
          </div>
        </div>

        <div class="summary-total-block">
          <span class="total-label">TOTAL</span>
          <span class="total-value">{{ formatPrice(total) }}</span>
        </div>

        <button class="checkout-mega-btn" type="button" @click="handleCheckout">
          PROCEED TO CHECKOUT
        </button>
        
        <div class="legal-notice">
          // PAYMENT METHOD: CASH ON DELIVERY ONLY<br>
          // VERIFIED ATELIER SYSTEM
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.atelier-cart {
  padding: 40px clamp(20px, 5vw, 60px);
  background-color: #f5f5f5;
  min-height: 100vh;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
}

.cart-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 40px;
  border-bottom: 4px solid #000;
  padding-bottom: 20px;
}

.identity h1 {
  font-size: 2.5rem;
  font-weight: 900;
  margin: 0;
  letter-spacing: -1px;
  color: #000;
  line-height: 1;
}

.tagline {
  font-family: 'Courier New', monospace;
  font-weight: bold;
  font-size: 0.9rem;
  margin: 8px 0 0 0;
  color: #333;
}

.btn-discard-all {
  background: transparent;
  border: none;
  font-family: 'Courier New', monospace;
  font-weight: bold;
  color: #000;
  cursor: pointer;
  padding: 5px 10px;
  transition: all 0.2s;
}

.btn-discard-all:hover:not(:disabled) {
  background: #000;
  color: #ffde00;
}

.btn-discard-all:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.empty-state {
  text-align: center;
  padding: 100px 20px;
  border: 4px dashed #ccc;
}

.empty-icon {
  font-size: 80px;
  font-weight: 300;
  line-height: 1;
  margin-bottom: 20px;
}

.empty-text {
  font-family: 'Courier New', monospace;
  font-weight: bold;
  margin-bottom: 30px;
}

.btn-catalog {
  background: #000;
  color: #fff;
  border: none;
  padding: 15px 30px;
  font-weight: bold;
  cursor: pointer;
  transition: transform 0.1s;
}

.btn-catalog:active {
  transform: scale(0.98);
}

.cart-layout {
  display: grid;
  grid-template-columns: 1fr 380px;
  gap: 40px;
  align-items: flex-start;
}

@media (max-width: 1024px) {
  .cart-layout {
    grid-template-columns: 1fr;
  }
}

.cart-items-list {
  display: flex;
  flex-direction: column;
}

.item-row {
  display: grid;
  grid-template-columns: 120px 1fr 180px;
  gap: 24px;
  padding: 30px 0;
  border-bottom: 4px solid #000;
}

.item-visual img,
.img-placeholder {
  width: 120px;
  height: 120px;
  object-fit: cover;
  border: 3px solid #000;
  background: #fff;
}

.img-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: monospace;
  font-weight: bold;
}

.item-content {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.item-name {
  font-size: 1.4rem;
  font-weight: 800;
  margin: 0;
  text-transform: uppercase;
}

.item-ref {
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  color: #666;
  margin: 4px 0 0 0;
}

.item-controls {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 15px;
}

.industrial-qty {
  display: flex;
  align-items: center;
  border: 2px solid #000;
}

.qty-btn {
  width: 36px;
  height: 36px;
  background: #000;
  color: #ffde00;
  border: none;
  font-size: 1.2rem;
  font-weight: 900;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qty-input {
  width: 50px;
  height: 36px;
  border: none;
  text-align: center;
  font-family: 'Courier New', monospace;
  font-weight: bold;
  font-size: 1rem;
  background: transparent;
}

.btn-discard {
  background: transparent;
  color: #e60000;
  border: 1px solid #e60000;
  padding: 5px 12px;
  font-family: 'Courier New', monospace;
  font-weight: bold;
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-discard:hover {
  background: #e60000;
  color: #fff;
}

.item-pricing {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: flex-end;
  text-align: right;
  gap: 5px;
}

.price-ttc {
  font-family: 'Courier New', monospace;
  font-size: 1.4rem;
  font-weight: 900;
  color: #000;
}

.price-ht {
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  color: #666;
}

.cart-summary-block {
  background: #000;
  color: #fff;
  padding: 30px;
  position: sticky;
  top: 20px;
}

.summary-title {
  font-size: 1.8rem;
  font-weight: 900;
  margin: 0 0 25px 0;
  color: #ffde00;
  border-left: 10px solid #ffde00;
  padding-left: 15px;
}

.summary-data {
  margin-bottom: 30px;
}

.data-line {
  display: flex;
  justify-content: space-between;
  margin-bottom: 15px;
  font-size: 0.9rem;
  border-bottom: 1px solid #333;
  padding-bottom: 10px;
}

.mono {
  font-family: 'Courier New', monospace;
  font-weight: bold;
}

.summary-total-block {
  margin: 30px 0;
  border-top: 2px solid #ffde00;
  padding-top: 20px;
}

.total-label {
  display: block;
  font-size: 0.8rem;
  color: #ffde00;
  margin-bottom: 5px;
}

.total-value {
  display: block;
  font-family: 'Courier New', monospace;
  font-size: 2.8rem;
  font-weight: 900;
  color: #ffde00;
  line-height: 1;
}

.checkout-mega-btn {
  width: 100%;
  background: #ffde00;
  color: #000;
  border: none;
  padding: 20px;
  font-size: 1.2rem;
  font-weight: 900;
  cursor: pointer;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-top: 10px;
  transition: all 0.2s;
}

.checkout-mega-btn:hover {
  background: #fff;
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(255, 222, 0, 0.4);
}

.legal-notice {
  margin-top: 25px;
  font-family: 'Courier New', monospace;
  font-size: 0.7rem;
  color: #666;
  line-height: 1.6;
}
</style>
