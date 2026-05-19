<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCustomerAuth } from '../../composables/auth/useCustomerAuth'
import { useCart } from '../../composables/front/useCart'

const route = useRoute()
const router = useRouter()
const { isRealCustomer, customerName, logout } = useCustomerAuth()
const { totalItems, hydrate } = useCart()

const menuOpen = ref(false)
const headerSearch = ref('')

const submitSearch = () => {
  const term = headerSearch.value.trim()
  if (!term) return
  router.push({ path: '/front/products', query: { q: term } })
  headerSearch.value = ''
  menuOpen.value = false
}

const onSearchKeydown = (e) => {
  if (e.key === 'Enter') submitSearch()
}

const navItems = computed(() => {
  const items = [
    { label: 'Catalogue', to: '/front/products' },
    { label: 'Panier', to: '/front/cart' },
    { label: 'Mes commandes', to: '/front/orders' },
  ]

  if (!isRealCustomer.value) {
    items.unshift({ label: 'Accueil', to: '/front' })
  }

  return items
})

const initials = computed(() => {
  const value = customerName.value || ''
  const parts = value.split(' ').filter(Boolean)
  if (!parts.length) {
    return 'CL'
  }
  return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join('')
})

const isActive = (path) => route.path === path

const handleLogout = async () => {
  await logout()
  router.push('/front')
}

hydrate()
</script>

<template>
  <header class="front-header">
    <div class="header-container">
      <div class="brand">
        <div class="brand-mark">PS</div>
        <div class="brand-text">
          <span class="brand-title">Atelier Boutique</span>
          <span class="brand-subtitle">PrestaShop Front</span>
        </div>
      </div>

      <nav class="nav" :class="{ open: menuOpen }">
        <router-link
          v-for="item in navItems"
          :key="item.label"
          :to="item.to"
          class="nav-link"
          :class="{ active: isActive(item.to) }"
        >
          {{ item.label }}
        </router-link>
      </nav>

      <div class="actions">
        <div class="search-bar">
          <input
            v-model="headerSearch"
            type="text"
            placeholder="Rechercher..."
            @keydown="onSearchKeydown"
          />
          <button class="search-btn" @click="submitSearch">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
              <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="2" />
              <path d="M14 14l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        <div class="user-controls">
          <router-link class="cart-trigger" to="/front/cart">
            <span class="cart-icon">🛒</span>
            <span class="cart-count" v-if="totalItems > 0">{{ totalItems }}</span>
          </router-link>

          <div class="customer-profile" v-if="isRealCustomer">
            <div class="avatar-sm">{{ initials }}</div>
            <div class="profile-dropdown">
              <span class="profile-name">{{ customerName }}</span>
              <button class="btn-logout-minimal" @click="handleLogout">Sortir</button>
            </div>
          </div>
          
          <router-link v-else class="btn-login" to="/front">
            Connexion
          </router-link>
        </div>

        <button class="menu-toggle" @click="menuOpen = !menuOpen">
          <div class="hamburger" :class="{ 'is-active': menuOpen }">
            <span></span><span></span><span></span>
          </div>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.front-header {
  height: 80px;
  background: #ffffff;
  border-bottom: 4px solid #111111;
  position: sticky;
  top: 0;
  z-index: 1000;
  padding: 0 40px;
}

.header-container {
  max-width: 1400px;
  margin: 0 auto;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
}

/* Brand */
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.brand-mark {
  width: 44px;
  height: 44px;
  background: #f6c21a;
  color: #111111;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 900;
  font-size: 18px;
  border-radius: 4px;
  transform: rotate(-3deg);
}

.brand-text {
  display: flex;
  flex-direction: column;
}

.brand-title {
  font-weight: 800;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #111111;
}

.brand-subtitle {
  font-size: 10px;
  color: #666;
  font-weight: 600;
}

/* Nav */
.nav {
  display: flex;
  gap: 25px;
}

.nav-link {
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  color: #111111;
  text-decoration: none;
  padding: 8px 0;
  position: relative;
  letter-spacing: 0.05em;
}

.nav-link::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 0;
  height: 3px;
  background: #f6c21a;
  transition: width 0.2s ease;
}

.nav-link:hover::after, .nav-link.active::after {
  width: 100%;
}

/* Search Bar */
.search-bar {
  display: flex;
  background: #f4f4f4;
  border-radius: 6px;
  padding-left: 15px;
  border: 2px solid transparent;
  transition: all 0.2s ease;
  width: 250px;
}

.search-bar:focus-within {
  border-color: #111111;
  background: #fff;
}

.search-bar input {
  border: none;
  background: transparent;
  width: 100%;
  height: 36px;
  outline: none;
  font-size: 12px;
  font-weight: 600;
}

.search-btn {
  background: none;
  border: none;
  padding: 0 12px;
  cursor: pointer;
  color: #111;
}

/* User Controls */
.user-controls {
  display: flex;
  align-items: center;
  gap: 20px;
}

.cart-trigger {
  position: relative;
  text-decoration: none;
  font-size: 20px;
}

.cart-count {
  position: absolute;
  top: -8px;
  right: -8px;
  background: #111111;
  color: #f6c21a;
  font-size: 10px;
  font-weight: 900;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}

.customer-profile {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar-sm {
  width: 32px;
  height: 32px;
  background: #111111;
  color: #f6c21a;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 11px;
}

.profile-dropdown {
  display: flex;
  flex-direction: column;
}

.profile-name {
  font-size: 11px;
  font-weight: 800;
  color: #111111;
}

.btn-logout-minimal {
  background: none;
  border: none;
  padding: 0;
  font-size: 10px;
  font-weight: 700;
  color: #666;
  text-align: left;
  cursor: pointer;
  text-decoration: underline;
}

.btn-login {
  background: #111111;
  color: #f6c21a;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  text-decoration: none;
}

/* Menu Toggle */
.menu-toggle {
  display: none;
}

@media (max-width: 1024px) {
  .nav { display: none; }
  .search-bar { display: none; }
  .menu-toggle { display: block; border: none; background: none; cursor: pointer; }
  
  .hamburger span {
    display: block;
    width: 25px;
    height: 3px;
    background: #111;
    margin: 5px 0;
    transition: 0.3s;
  }
}

@media (max-width: 768px) {
  .front-header { padding: 0 20px; }
  .profile-dropdown { display: none; }
}
</style>

