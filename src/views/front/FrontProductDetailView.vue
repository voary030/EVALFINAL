<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getCombinationById, getFrontProductById, getProductImageUrl } from '../../services/frontoffice/products'
import { getStockAvailable } from '../../services/frontoffice/stockService'
import { getProductBadge } from '../../utils/productBadge'
import { computePriceTtc, getTaxRateForGroup } from '../../services/frontoffice/taxService'
import { useCart } from '../../composables/front/useCart'

const route = useRoute()
const router = useRouter()

const product = ref(null)
const loading = ref(true)
const error = ref('')
const quantity = ref(1)
const selectedCombination = ref('')
const combinationData = ref(null)
const combinationLoading = ref(false)
const combinationOptions = ref([])
const combinationOptionsLoading = ref(false)
const addMessage = ref('')
const addError = ref('')
const addLoading = ref(false)
const taxRate = ref(0)
const stockAvailable = ref(null)
const stockLoading = ref(false)

const { addItem, hydrate } = useCart()

const formatPrice = (price) => {
  const value = parseFloat(price || 0)
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(value)
}

const sanitizeHtml = (value) => {
  if (!value) {
    return ''
  }
  return String(value).replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
}

const imageUrl = computed(() => {
  if (!product.value) {
    return ''
  }
  return getProductImageUrl(product.value.id, product.value.imageId)
})

const hasCombinations = computed(() => (product.value?.combinationIds || []).length > 0)
const badge = computed(() => getProductBadge(product.value?.dateAvailability))

const displayPrice = computed(() => {
  const base = Number(product.value?.price || 0)
  const impact = Number(combinationData.value?.price || 0)
  const priceHt = base + impact
  return computePriceTtc(priceHt, taxRate.value).toFixed(2)
})

const displayPriceHt = computed(() => {
  const base = Number(product.value?.price || 0)
  const impact = Number(combinationData.value?.price || 0)
  return (base + impact).toFixed(2)
})

const safeDescription = computed(() => sanitizeHtml(product.value?.description || ''))
const stockQuantity = computed(() => {
  if (!stockAvailable.value) {
    return null
  }
  const qty = Number(stockAvailable.value.quantity)
  return Number.isNaN(qty) ? null : qty
})

const loadProduct = async (id) => {
  loading.value = true
  error.value = ''
  selectedCombination.value = ''
  combinationData.value = null
  combinationOptions.value = []
  addMessage.value = ''
  stockAvailable.value = null

  try {
    const result = await getFrontProductById(id)
    if (!result) {
      error.value = 'Produit introuvable.'
      product.value = null
    } else {
      product.value = result
      const [rate] = await Promise.all([
        getTaxRateForGroup(result.taxRulesGroupId),
        loadCombinationOptions(result.combinationIds),
      ])
      taxRate.value = rate
      if (!(result.combinationIds || []).length) {
        await loadStock({ productId: result.id, combinationId: 0 })
      }
    }
  } catch (err) {
    error.value = err?.message || 'Impossible de charger le produit.'
  } finally {
    loading.value = false
  }
}

const loadCombinationOptions = async (comboIds = []) => {
  if (!comboIds.length) {
    combinationOptions.value = []
    return
  }

  combinationOptionsLoading.value = true
  try {
    const entries = await Promise.all(
      comboIds.map(async (comboId) => {
        try {
          const combo = await getCombinationById(comboId)
          const label = combo?.attributeLabel || combo?.reference || `Variante #${comboId}`
          return { id: String(comboId), label }
        } catch (err) {
          return { id: String(comboId), label: `Variante #${comboId}` }
        }
      })
    )
    combinationOptions.value = entries
  } finally {
    combinationOptionsLoading.value = false
  }
}

const loadCombination = async (comboId) => {
  if (!comboId) {
    combinationData.value = null
    return
  }

  combinationLoading.value = true
  try {
    combinationData.value = await getCombinationById(comboId)
  } catch (err) {
    combinationData.value = null
  } finally {
    combinationLoading.value = false
  }
}

const loadStock = async ({ productId, combinationId }) => {
  stockLoading.value = true
  try {
    stockAvailable.value = await getStockAvailable({
      productId,
      combinationId: combinationId || 0,
    })
  } catch (err) {
    stockAvailable.value = null
  } finally {
    stockLoading.value = false
  }
}

const handleAddToCart = async () => {
  if (!product.value) {
    return
  }

  if (hasCombinations.value && !selectedCombination.value) {
    addError.value = 'Selectionnez une variante.'
    return
  }

  addMessage.value = ''
  addError.value = ''
  addLoading.value = true

  try {
    const variantLabel = combinationData.value?.attributeLabel ||
      (selectedCombination.value ? `Variante #${selectedCombination.value}` : '')

    await addItem({
      productId: product.value.id,
      combinationId: selectedCombination.value || 0,
      name: product.value.name,
      reference: product.value.reference,
      price: displayPrice.value,
      taxRate: taxRate.value,
      imageUrl: imageUrl.value,
      variantLabel,
      quantity: quantity.value,
    })

    addMessage.value = 'Produit ajouté au panier.'
  } catch (err) {
    addError.value = err?.message || 'Impossible d\'ajouter au panier.'
  } finally {
    addLoading.value = false
  }
}

const goBack = () => {
  router.push('/front/products')
}

watch(
  () => route.params.id,
  (id) => {
    if (id) {
      loadProduct(id)
    }
  }
)

onMounted(() => {
  hydrate()
  if (route.params.id) {
    loadProduct(route.params.id)
  }
})

watch(selectedCombination, (comboId) => {
  loadCombination(comboId)
  if (!product.value) {
    return
  }
  if (hasCombinations.value) {
    if (!comboId) {
      stockAvailable.value = null
      return
    }
    loadStock({ productId: product.value.id, combinationId: comboId })
    return
  }
  loadStock({ productId: product.value.id, combinationId: 0 })
})
</script>

<template>
  <div class="atelier-product-view">
    <div class="navigation-header">
      <button class="btn-back" type="button" @click="goBack">[ BACK_TO_SHOP ]</button>
    </div>

    <div v-if="loading" class="atelier-skeleton">
      <div class="skeleton-image"></div>
      <div class="skeleton-info"></div>
    </div>

    <div v-else-if="error" class="atelier-error-box">
      <p>!! ERROR: {{ error }} !!</p>
    </div>

    <div v-else-if="product" class="atelier-grid">
      <!-- LEFT COLUMN: MEDIA -->
      <div class="atelier-media">
        <div class="media-frame">
          <div v-if="badge" class="atelier-badge">{{ badge }}</div>
          <img v-if="imageUrl" :src="imageUrl" :alt="product.name" />
          <div v-else class="no-image-placeholder">NO_IMAGE_AVAILABLE</div>
        </div>
      </div>

      <!-- RIGHT COLUMN: INFO -->
      <div class="atelier-info">
        <header class="product-header">
          <span class="category-tag">ORIGIN // {{ product.reference || 'REF-' + product.id }}</span>
          <h1 class="product-title">{{ product.name }}</h1>
        </header>

        <div class="price-impact-block">
          <div class="price-tag-large">
            <span class="price-value">{{ formatPrice(displayPrice) }}</span>
            <span class="price-label">EUR_TTC</span>
          </div>
          <div class="price-tag-sub">
            VAT_EXCL: {{ formatPrice(displayPriceHt) }}
          </div>
        </div>

        <section class="industrial-selectors">
          <!-- COMBINATIONS -->
          <div v-if="hasCombinations" class="selector-field">
            <label class="field-label">SELECT_VARIANT</label>
            <div class="custom-select-wrapper">
              <select v-model="selectedCombination" :disabled="combinationLoading || combinationOptionsLoading">
                <option value="">-- CHOOSE_OPTION --</option>
                <option v-for="option in combinationOptions" :key="option.id" :value="option.id">
                  {{ option.label }}
                </option>
              </select>
            </div>
          </div>

          <!-- QUANTITY & STOCK -->
          <div class="selector-row">
            <div class="selector-field qty-field">
              <label class="field-label">QTY</label>
              <div class="qty-dial">
                <button type="button" @click="quantity = Math.max(1, quantity - 1)">-</button>
                <input type="number" v-model.number="quantity" min="1" readonly />
                <button type="button" @click="quantity += 1">+</button>
              </div>
            </div>

            <div class="selector-field stock-field">
              <label class="field-label">AVAILABILITY</label>
              <div class="stock-display" :class="{ 'no-stock': stockQuantity === 0 }">
                <span v-if="hasCombinations && !selectedCombination">WAIT_FOR_SELECTION</span>
                <span v-else-if="stockLoading">SCANNING...</span>
                <span v-else>{{ stockQuantity ?? 'UNKNOWN' }} UNITS</span>
              </div>
            </div>
          </div>
        </section>

        <div class="action-footer">
          <button 
            class="btn-industrial-buy" 
            type="button" 
            @click="handleAddToCart" 
            :disabled="addLoading"
          >
            {{ addLoading ? 'PROCESSING...' : 'ADD_TO_CART' }}
          </button>
          
          <div v-if="addMessage" class="feedback-msg success">>> {{ addMessage }}</div>
          <div v-if="addError" class="feedback-msg error">>> ERROR: {{ addError }}</div>
        </div>

        <div class="product-technical-specs">
          <h3 class="specs-title">TECHNICAL_SPECIFICATIONS</h3>
          <div class="specs-content" v-if="safeDescription" v-html="safeDescription"></div>
          <div v-else class="specs-content">NO_SPEC_DATA_LOADED</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* RESET & BASE */
.atelier-product-view {
  --black: #000000;
  --yellow: #ffee00;
  --white: #ffffff;
  
  background-color: var(--white);
  color: var(--black);
  padding: 40px;
  font-family: 'Inter', sans-serif;
  min-height: 100vh;
}

/* NAVIGATION */
.navigation-header {
  margin-bottom: 40px;
}

.btn-back {
  background: none;
  border: none;
  font-family: 'Courier New', Courier, monospace;
  font-weight: bold;
  font-size: 14px;
  cursor: pointer;
  padding: 0;
  color: var(--black);
}

.btn-back:hover {
  text-decoration: underline;
}

/* GRID LAYOUT */
.atelier-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 60px;
  align-items: start;
}

@media (max-width: 900px) {
  .atelier-grid {
    grid-template-columns: 1fr;
    gap: 40px;
  }
}

/* LEFT COLUMN: MEDIA */
.atelier-media {
  position: sticky;
  top: 40px;
}

.media-frame {
  border: 8px solid var(--black);
  background: #f0f0f0;
  position: relative;
  aspect-ratio: 1/1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.media-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.atelier-badge {
  position: absolute;
  top: 20px;
  left: -8px; /* Slightly overlapping the border */
  background: var(--yellow);
  color: var(--black);
  padding: 8px 16px;
  font-weight: 900;
  text-transform: uppercase;
  font-size: 14px;
  border: 4px solid var(--black);
  z-index: 10;
}

.no-image-placeholder {
  font-family: 'Courier New', Courier, monospace;
  font-weight: bold;
  color: #999;
}

/* RIGHT COLUMN: INFO */
.atelier-info {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.category-tag {
  font-family: 'Courier New', Courier, monospace;
  font-size: 12px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: #666;
  display: block;
  margin-bottom: 8px;
}

.product-title {
  font-size: 64px;
  line-height: 0.9;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -3px;
  margin: 0;
}

/* PRICE BLOCK */
.price-impact-block {
  display: inline-flex;
  flex-direction: column;
}

.price-tag-large {
  background: var(--black);
  color: var(--yellow);
  padding: 12px 24px;
  display: flex;
  align-items: baseline;
  gap: 12px;
  width: fit-content;
}

.price-value {
  font-family: 'Courier New', Courier, monospace;
  font-size: 32px;
  font-weight: bold;
}

.price-label {
  font-size: 14px;
  font-weight: bold;
}

.price-tag-sub {
  font-family: 'Courier New', Courier, monospace;
  font-size: 12px;
  margin-top: 4px;
  color: #666;
}

/* INDUSTRIAL SELECTORS */
.industrial-selectors {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.selector-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.selector-row {
  display: flex;
  gap: 20px;
}

.field-label {
  font-family: 'Courier New', Courier, monospace;
  font-size: 12px;
  font-weight: bold;
  color: #000;
}

/* Custom Select */
.custom-select-wrapper select {
  width: 100%;
  appearance: none;
  background: var(--white);
  border: 4px solid var(--black);
  padding: 12px;
  font-weight: bold;
  font-family: 'Courier New', Courier, monospace;
  border-radius: 0;
}

/* Qty Dial */
.qty-dial {
  display: flex;
  border: 4px solid var(--black);
}

.qty-dial button {
  background: var(--white);
  border: none;
  width: 48px;
  height: 48px;
  font-size: 24px;
  font-weight: bold;
  cursor: pointer;
}

.qty-dial button:hover {
  background: var(--yellow);
}

.qty-dial input {
  width: 60px;
  border: none;
  border-left: 4px solid var(--black);
  border-right: 4px solid var(--black);
  text-align: center;
  font-size: 18px;
  font-weight: bold;
  font-family: 'Courier New', Courier, monospace;
}

/* Stock Display */
.stock-display {
  height: 56px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  background: #f0f0f0;
  border: 4px solid var(--black);
  font-family: 'Courier New', Courier, monospace;
  font-weight: bold;
  font-size: 14px;
}

/* BUY BUTTON */
.btn-industrial-buy {
  width: 100%;
  background: var(--yellow);
  color: var(--black);
  border: 4px solid var(--black);
  padding: 24px;
  font-size: 24px;
  font-weight: 900;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: 8px 8px 0px var(--black);
  transition: transform 0.1s, box-shadow 0.1s;
}

.btn-industrial-buy:active {
  transform: translate(4px, 4px);
  box-shadow: 4px 4px 0px var(--black);
}

.btn-industrial-buy:disabled {
  background: #ccc;
  cursor: not-allowed;
  box-shadow: none;
  transform: none;
}

.feedback-msg {
  margin-top: 16px;
  font-family: 'Courier New', Courier, monospace;
  font-size: 14px;
  font-weight: bold;
}

.feedback-msg.success { color: #008800; }
.feedback-msg.error { color: #cc0000; }

/* SPECS */
.product-technical-specs {
  border-top: 4px solid var(--black);
  padding-top: 24px;
  margin-top: 20px;
}

.specs-title {
  font-family: 'Courier New', Courier, monospace;
  font-size: 16px;
  font-weight: 900;
  margin-bottom: 16px;
}

.specs-content {
  font-size: 15px;
  line-height: 1.6;
  color: #333;
}

.specs-content :deep(p) { margin-bottom: 12px; }

/* SKELETON */
.atelier-skeleton {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 60px;
}

.skeleton-image {
  aspect-ratio: 1/1;
  background: #eee;
  border: 8px solid #eee;
}

.skeleton-info {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.atelier-error-box {
  padding: 40px;
  border: 4px dashed red;
  color: red;
  font-family: 'Courier New', Courier, monospace;
  font-weight: bold;
  text-align: center;
}
</style>
