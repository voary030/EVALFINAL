<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FrontProductCard from '../../components/front/FrontProductCard.vue'
import { getFrontCategories } from '../../services/frontoffice/categories'
import { getFrontProducts, getProductImageUrl } from '../../services/frontoffice/products'
import { computePriceTtc, getTaxRateForGroup } from '../../services/frontoffice/taxService'
import { useCart } from '../../composables/front/useCart'
import { getProductBadge } from '../../utils/productBadge'

const products = ref([])
const loading = ref(true)
const error = ref('')
const searchTerm = ref('')
const sortBy = ref('featured')
const router = useRouter()
const categories = ref([])
const categoryId = ref('')
const priceMin = ref('')
const priceMax = ref('')

const DEFAULT_FILTERS = {
  criteria: {
    name: '',
    categoryId: '',
    priceMin: '',
    priceMax: '',
  },
}

const filterState = ref({ ...DEFAULT_FILTERS })

const PAGE_SIZE = 24
const currentPage = ref(1)
const totalPages = ref(null)
const totalProducts = ref(null)

const route = useRoute()
const { addItem, hydrate } = useCart()

const logProductBadges = (items) => {
  if (!import.meta.env.DEV) {
    return
  }

  const rows = items.map((item) => ({
    id: item.id,
    name: item.name,
    dateAvailability: item.dateAvailability,
    badge: getProductBadge(item.dateAvailability),
  }))

  console.table(rows)
}

const normalizeValue = (value) => String(value || '').trim()

const buildCriteria = () => ({
  name: normalizeValue(searchTerm.value),
  categoryId: normalizeValue(categoryId.value),
  priceMin: normalizeValue(priceMin.value),
  priceMax: normalizeValue(priceMax.value),
})

const handleApplyFilters = (payload) => {
  filterState.value = { ...filterState.value, ...payload }
  currentPage.value = 1
  loadProducts(1)
}

const handleResetFilters = () => {
  searchTerm.value = ''
  categoryId.value = ''
  priceMin.value = ''
  priceMax.value = ''
  filterState.value = { ...DEFAULT_FILTERS }
  currentPage.value = 1
  loadProducts(1)
}

const resolveSort = () => {
  switch (sortBy.value) {
    case 'price-asc':
      return { field: 'price', direction: 'ASC' }
    case 'price-desc':
      return { field: 'price', direction: 'DESC' }
    case 'name-asc':
      return { field: 'name', direction: 'ASC' }
    default:
      return null
  }
}

const loadProducts = async (page = currentPage.value) => {
  loading.value = true
  error.value = ''

  try {
    const result = await getFrontProducts({
      page,
      pageSize: PAGE_SIZE,
      filters: filterState.value.criteria,
      sort: resolveSort(),
      withTotal: true,
    })
    logProductBadges(result.items)
    const enriched = await Promise.all(
      result.items.map(async (item) => {
        const taxRate = await getTaxRateForGroup(item.taxRulesGroupId)
        const priceTtc = computePriceTtc(item.price, taxRate)
        return {
          ...item,
          taxRate,
          priceTtc,
          imageUrl: getProductImageUrl(item.id, item.imageId),
        }
      })
    )
    products.value = enriched
    currentPage.value = page
    totalProducts.value = result.total
    totalPages.value = result.totalPages
  } catch (err) {
    error.value = err?.message || 'Impossible de charger les produits.'
  } finally {
    loading.value = false
  }
}

const goToPage = (page) => {
  if (page < 1 || (totalPages.value && page > totalPages.value)) return
  loadProducts(page)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const loadCategories = async () => {
  try {
    categories.value = await getFrontCategories()
  } catch {
    categories.value = []
  }
}

const handleAdd = (product) => {
  if ((product.combinationIds || []).length > 0) {
    router.push(`/front/products/${product.id}`)
    return
  }

  addItem({
    productId: product.id,
    combinationId: 0,
    name: product.name,
    reference: product.reference,
    price: product.priceTtc || product.price,
    taxRate: product.taxRate || 0,
    imageUrl: product.imageUrl,
    quantity: 1,
  })
}

const stats = computed(() => {
  const total = products.value.length
  const prices = products.value.map((item) => parseFloat(item.priceTtc || item.price || 0))
  const avg = total ? (prices.reduce((sum, value) => sum + value, 0) / total) : 0
  return {
    total,
    avg: avg.toFixed(2),
  }
})

let filterTimer = null
const scheduleReload = () => {
  if (filterTimer) clearTimeout(filterTimer)
  filterTimer = setTimeout(() => {
    handleApplyFilters({ criteria: buildCriteria() })
  }, 350)
}

watch([searchTerm, categoryId, priceMin, priceMax, sortBy], scheduleReload)

onMounted(() => {
  hydrate()
  // Initialiser le champ de recherche depuis ?q= (venant du header)
  if (route.query.q) {
    searchTerm.value = String(route.query.q)
  }
  loadProducts()
  loadCategories()
})
</script>

<template>
  <div class="atelier-theme">
    <header class="atelier-header">
      <div class="header-content">
        <div class="title-bg">
          <h1>ATELIER // CATALOGUE</h1>
        </div>
        <p class="subtitle">SÉLECTION PREMIUM — PRÉCISION ET QUALITÉ</p>
      </div>
    </header>

    <main class="atelier-main">
      <section class="atelier-toolbar">
        <div class="filters-grid">
          <div class="filter-group">
            <label>NOM_PRODUIT</label>
            <input v-model="searchTerm" type="text" placeholder="RECHERCHE..." />
          </div>
          
          <div class="filter-group">
            <label>CATÉGORIE</label>
            <select v-model="categoryId">
              <option value="">TOUTES</option>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name.toUpperCase() }}
              </option>
            </select>
          </div>

          <div class="filter-group mini">
            <label>PRIX_MIN</label>
            <input v-model="priceMin" type="number" step="0.01" />
          </div>

          <div class="filter-group mini">
            <label>PRIX_MAX</label>
            <input v-model="priceMax" type="number" step="0.01" />
          </div>

          <div class="filter-group">
            <label>TRIER_PAR</label>
            <select v-model="sortBy">
              <option value="featured">VEDETTE</option>
              <option value="price-asc">PRIX ASC</option>
              <option value="price-desc">PRIX DESC</option>
              <option value="name-asc">NOM A-Z</option>
            </select>
          </div>
        </div>

        <div class="toolbar-footer">
          <div v-if="totalProducts" class="results-count">
            [{{ totalProducts }}] UNITES_TOTALES
          </div>
          <button class="btn-reset" @click="handleResetFilters">RESET_ALL</button>
        </div>
      </section>

      <div v-if="error" class="atelier-error">
        [ERROR] {{ error }}
      </div>

      <div v-if="loading" class="atelier-grid loading">
        <div v-for="n in 8" :key="n" class="skeleton-frame">
          <div class="shimmer"></div>
        </div>
      </div>

      <div v-else class="atelier-grid">
        <FrontProductCard
          v-for="product in products"
          :key="product.id"
          :product="product"
          @add="handleAdd"
          class="atelier-card-wrapper"
        />
      </div>

      <!-- Custom Styled Pagination -->
      <nav v-if="totalPages && totalPages > 1" class="atelier-pagination">
        <button 
          class="pag-btn" 
          :disabled="currentPage <= 1"
          @click="goToPage(currentPage - 1)"
        >
          PREV_
        </button>
        
        <div class="pag-numbers">
          <span class="current">{{ currentPage }}</span>
          <span class="separator">/</span>
          <span class="total">{{ totalPages }}</span>
        </div>

        <button 
          class="pag-btn" 
          :disabled="currentPage >= totalPages"
          @click="goToPage(currentPage + 1)"
        >
          _NEXT
        </button>
      </nav>
    </main>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');

.atelier-theme {
  --yellow: #f6c21a;
  --black: #0d0d0d;
  --dark-grey: #1a1a1a;
  --mid-grey: #333333;
  --white: #ffffff;
  
  min-height: 100vh;
  background-color: #f5f5f5;
  color: var(--black);
  font-family: 'JetBrains Mono', monospace;
  padding-bottom: 80px;
}

.atelier-header {
  background-color: var(--black);
  color: var(--yellow);
  padding: 60px 20px;
  text-align: center;
  border-bottom: 8px solid var(--yellow);
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
}

.title-bg {
  display: inline-block;
  border: 4px solid var(--yellow);
  padding: 10px 30px;
  margin-bottom: 15px;
}

.atelier-header h1 {
  font-size: clamp(24px, 5vw, 48px);
  font-weight: 800;
  margin: 0;
  letter-spacing: -0.02em;
}

.subtitle {
  font-size: 14px;
  letter-spacing: 0.3em;
  margin: 0;
  opacity: 0.8;
}

.atelier-main {
  max-width: 1400px;
  margin: -40px auto 0;
  padding: 0 20px;
}

.atelier-toolbar {
  background: var(--white);
  border: 2px solid var(--black);
  padding: 25px;
  margin-bottom: 40px;
  box-shadow: 10px 10px 0px var(--black);
}

.filters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
  margin-bottom: 20px;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-group.mini {
  max-width: 120px;
}

.filter-group label {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
}

.filter-group input, 
.filter-group select {
  border: 2px solid var(--black);
  padding: 10px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 14px;
  outline: none;
  background: transparent;
  transition: all 0.2s ease;
}

.filter-group input:focus, 
.filter-group select:focus {
  background: var(--yellow);
  box-shadow: 4px 4px 0 var(--black);
}

.toolbar-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 20px;
  border-top: 1px solid #eee;
}

.results-count {
  font-size: 12px;
  font-weight: 800;
}

.btn-reset {
  background: var(--black);
  color: var(--white);
  border: none;
  padding: 8px 16px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.btn-reset:hover {
  background: var(--mid-grey);
}

.atelier-error {
  background: #ff0000;
  color: white;
  padding: 15px;
  margin-bottom: 20px;
  font-weight: 800;
}

.atelier-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 30px;
}

.atelier-card-wrapper {
  transition: transform 0.2s ease;
}

.atelier-card-wrapper:hover {
  transform: translateY(-5px);
}

/* Skeleton Styles */
.skeleton-frame {
  height: 400px;
  background: #e0e0e0;
  border: 2px solid var(--black);
  position: relative;
  overflow: hidden;
}

.shimmer {
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
  animation: shimmer-anim 1.5s infinite;
}

@keyframes shimmer-anim {
  100% { left: 100%; }
}

/* Pagination */
.atelier-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 30px;
  margin-top: 60px;
}

.pag-btn {
  background: var(--black);
  color: var(--white);
  border: none;
  padding: 12px 24px;
  font-family: 'JetBrains Mono', monospace;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s ease;
}

.pag-btn:not(:disabled):hover {
  background: var(--yellow);
  color: var(--black);
  box-shadow: 6px 6px 0 var(--black);
}

.pag-btn:disabled {
  opacity: 0.2;
  cursor: not-allowed;
}

.pag-numbers {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 24px;
  font-weight: 800;
}

.separator {
  color: var(--yellow);
  font-size: 18px;
}

.total {
  font-size: 16px;
  opacity: 0.5;
}

@media (max-width: 768px) {
  .atelier-main {
    margin-top: -20px;
  }
  
  .filters-grid {
    grid-template-columns: 1fr;
  }
  
  .filter-group.mini {
    max-width: none;
  }
}
</style>
