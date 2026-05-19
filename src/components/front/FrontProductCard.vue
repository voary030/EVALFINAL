<script setup>
import { computed } from 'vue'
import { getProductBadge } from '../../utils/productBadge'

const props = defineProps({
  product: { type: Object, required: true },
})

const emit = defineEmits(['add'])

const hasCombinations = computed(() => (props.product.combinationIds || []).length > 0)
const badge = computed(() => getProductBadge(props.product.dateAvailability))

const formatPrice = (price) => {
  const value = parseFloat(price || 0)
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(value)
}

const shortDescription = computed(() => {
  const text = String(props.product.descriptionShort || props.product.description || '')
  const clean = text.replace(/<[^>]+>/g, '').trim()
  if (!clean) {
    return 'Description produit indisponible.'
  }
  return clean.length > 120 ? `${clean.slice(0, 120)}...` : clean
})
</script>

<template>
  <article class="card">
    <div class="card-media">
      <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" />
      <div v-else class="media-placeholder">
        <span>Prêt pour l'Atelier</span>
      </div>
      <div v-if="badge" class="badge-overlay">
        <span class="product-badge" :class="`product-badge--${badge.toLowerCase()}`">
          {{ badge }}
        </span>
      </div>
      <div class="card-overlay">
        <router-link class="btn-view" :to="`/front/products/${product.id}`">
          Aperçu rapide
        </router-link>
      </div>
    </div>

    <div class="card-content">
      <div class="card-header">
        <span class="category-tag">Collection Premium</span>
        <div class="price-wrapper">
          <span class="price-main">{{ formatPrice(product.priceTtc || product.price) }}</span>
          <span class="price-sub">{{ formatPrice(product.price) }} HT</span>
        </div>
      </div>
      
      <h3 class="product-title">{{ product.name || 'Produit sans nom' }}</h3>
      <p class="product-desc">{{ shortDescription }}</p>

      <div class="card-footer">
        <span class="product-id">Ref. #{{ product.id }}</span>
        <button
          class="btn-add-cart"
          type="button"
          @click="emit('add', product)"
        >
          <span class="icon">{{ hasCombinations ? '⚙' : '+' }}</span>
          {{ hasCombinations ? 'Options' : 'Panier' }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  background: #ffffff;
  border: 1px solid #e0e0e0;
  border-bottom: 4px solid #111111;
  transition: all 0.3s cubic-bezier(0.165, 0.84, 0.44, 1);
  position: relative;
}

.card:hover {
  transform: translateY(-8px);
  border-color: #111111;
  box-shadow: 0 15px 30px rgba(0,0,0,0.1);
}

.card-media {
  position: relative;
  aspect-ratio: 1;
  background: #f9f9f9;
  overflow: hidden;
}

.card-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.card:hover .card-media img {
  transform: scale(1.1);
}

.badge-overlay {
  position: absolute;
  top: 15px;
  right: 15px;
}

.product-badge {
  background: #f6c21a;
  color: #111111;
  font-size: 10px;
  font-weight: 900;
  padding: 4px 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  border: 1px solid #111111;
}

.card-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 20px;
  background: linear-gradient(0deg, rgba(17,17,17,0.4) 0%, transparent 100%);
  opacity: 0;
  transition: opacity 0.3s ease;
  display: flex;
  justify-content: center;
}

.card:hover .card-overlay {
  opacity: 1;
}

.btn-view {
  background: #ffffff;
  color: #111111;
  padding: 10px 20px;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  text-decoration: none;
  border: 2px solid #111111;
}

/* Content */
.card-content {
  padding: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.category-tag {
  font-size: 9px;
  font-weight: 800;
  text-transform: uppercase;
  color: #999;
  letter-spacing: 0.15em;
}

.price-wrapper {
  display: flex;
  flex-direction: column;
  text-align: right;
}

.price-main {
  font-size: 18px;
  font-weight: 900;
  color: #111111;
}

.price-sub {
  font-size: 10px;
  color: #888;
  font-weight: 600;
}

.product-title {
  font-size: 16px;
  font-weight: 800;
  margin-bottom: 8px;
  color: #111;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-desc {
  font-size: 12px;
  color: #666;
  line-height: 1.5;
  margin-bottom: 20px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 15px;
  border-top: 1px solid #eee;
}

.product-id {
  font-size: 10px;
  font-weight: 700;
  color: #bbb;
}

.btn-add-cart {
  background: #f6c21a;
  color: #111111;
  border: 2px solid #111111;
  padding: 6px 14px;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-add-cart:hover {
  background: #111111;
  color: #f6c21a;
}
</style>

