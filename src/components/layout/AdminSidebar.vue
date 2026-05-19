<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '../../composables/auth/useAuth'

const route = useRoute()
const { store, logout } = useAuth()

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
  placement: {
    type: String,
    default: 'sidebar',
  },
})

const emit = defineEmits(['toggle'])

const adminEmail = computed(() => store.adminSession?.email || 'Admin')

const handleLogout = async () => {
  await logout()
}

const navGroups = [
  {
    label: 'Principal',
    items: [
      { name: 'Dashboard', icon: 'dashboard', to: '/dashboard', enabled: true },
      { name: 'Statistiques', icon: 'benefice', to: '/stats', enabled: true },
      { name: 'Bénéfices', icon: 'benefice', to: '/benefice', enabled: false },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { name: 'Catégories', icon: 'categories', to: '/categories', enabled: false },
      { name: 'Marques', icon: 'brands', to: '/manufacturers', enabled: false },
      { name: 'Fournisseurs', icon: 'suppliers', to: '/suppliers', enabled: false },
    ],
  },
  {
    label: 'Ventes',
    items: [
      { name: 'Commandes', icon: 'orders', to: '/orders', enabled: true },
      { name: 'Paniers', icon: 'carts', to: '/carts', enabled: false },
      { name: 'Factures', icon: 'invoices', to: '/invoices', enabled: false },
    ],
  },
  {
    label: 'Clients',
    items: [
      { name: 'Clients', icon: 'customers', to: '/customers', enabled: false },
      { name: 'Adresses', icon: 'addresses', to: '/addresses', enabled: false },
    ],
  },
  {
    label: 'Stock',
    items: [
      { name: 'Ajout de stock', icon: 'stock', to: '/stock', enabled: true },
      { name: 'Historique', icon: 'movements', to: '/stock-history', enabled: true },
    ],
  },
  {
    label: 'Maintenance',
    items: [
      { name: 'Reinitialisation', icon: 'reset', to: '/reset', enabled: true },
      { name: 'Import Wizard', icon: 'import', to: '/import', enabled: true },
    ],
  },
]

const isActive = (to) => {
  return route.path === to
}

const isHeaderPlacement = computed(() => props.placement === 'header')
</script>

<template>
  <aside class="sidebar" :class="[placement, { collapsed }]">
    <!-- Brand -->
    <div class="brand">

      <transition name="fade-text">
        <div v-if="!collapsed" class="brand-text">
          <h1 class="brand-name">3248</h1>
          <span class="brand-sub">Admin</span>
        </div>
      </transition>
    </div>

    <!-- Search Box (Intégré en haut du sidebar) -->
    <div v-if="!collapsed" class="sidebar-search">
      <div class="search-box">
        <svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.5" />
          <path d="M11 11l3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
        <input type="text" placeholder="Rechercher..." class="search-input" />
      </div>
    </div>

    <!-- Navigation -->
    <nav class="nav">
      <div v-for="group in navGroups" :key="group.label" class="nav-group">
        <transition name="fade-text">
          <span v-if="!collapsed" class="nav-group-label">{{ group.label }}</span>
        </transition>
        <div v-if="collapsed" class="nav-group-divider"></div>

        <template v-for="item in group.items" :key="item.to">
          <router-link
            v-if="item.enabled"
            :to="item.to"
            class="nav-item"
            :class="{ active: isActive(item.to) }"
          >
            <span class="nav-icon" v-html="getIcon(item.icon)"></span>
            <transition name="fade-text">
              <span v-if="!collapsed" class="nav-label">{{ item.name }}</span>
            </transition>
            <transition name="fade-text">
              <span v-if="!collapsed && isActive(item.to)" class="nav-active-dot"></span>
            </transition>
          </router-link>

          <div v-else class="nav-item disabled" :title="item.name + ' (bientôt)'">
            <span class="nav-icon" v-html="getIcon(item.icon)"></span>
            <transition name="fade-text">
              <span v-if="!collapsed" class="nav-label">{{ item.name }}</span>
            </transition>
          </div>
        </template>
      </div>
    </nav>

    <!-- Bottom Actions / User Section -->
    <div class="sidebar-footer">
      <div class="user-section" :class="{ 'user-section--collapsed': collapsed }">
        <div class="user-info-main">
          <div class="user-avatar">
            <span>{{ adminEmail.charAt(0).toUpperCase() }}</span>
          </div>
          <transition name="fade-text">
            <div v-if="!collapsed" class="user-details">
              <span class="user-email">{{ adminEmail }}</span>
              <span class="user-role">Administrateur</span>
            </div>
          </transition>
        </div>
        <button v-if="!collapsed" class="btn-logout-icon" @click="handleLogout" title="Déconnexion">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M11.25 12.75l3-3-3-3M14.25 9.75h-7.5M8.25 3.75h-3a1.5 1.5 0 00-1.5 1.5v9a1.5 1.5 0 001.5 1.5h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>

      <!-- Collapse toggle -->
      <button class="collapse-btn" @click="emit('toggle')" :title="collapsed ? 'Ouvrir le menu' : 'Réduire le menu'">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" :style="{ transform: collapsed ? 'rotate(180deg)' : 'none' }">
          <path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <transition name="fade-text">
          <span v-if="!collapsed">Réduire le menu</span>
        </transition>
      </button>
    </div>
  </aside>
</template>

<script>
function getIcon(name) {
  const icons = {
    dashboard: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="2" y="2" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="2" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="11" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="11" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/></svg>`,
    products: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 6l7-4 7 4v8l-7 4-7-4V6z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 6l7 4m0 0l7-4m-7 4v8" stroke="currentColor" stroke-width="1.5"/></svg>`,
    categories: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M2 5a2 2 0 012-2h4l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V5z" stroke="currentColor" stroke-width="1.5"/></svg>`,
    brands: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M7 10l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    suppliers: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M13 3H7a2 2 0 00-2 2v10a2 2 0 002 2h6a2 2 0 002-2V5a2 2 0 00-2-2z" stroke="currentColor" stroke-width="1.5"/><path d="M8 7h4M8 10h4M8 13h2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    carts: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 3h2l.4 2M7 13h8l2-8H5.4M7 13l-.4-2m.4 2a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm8 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    orders: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M6 7h8M6 10h8M6 13h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    invoices: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M5 3h7l4 4v10a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z" stroke="currentColor" stroke-width="1.5"/><path d="M12 3v4h4M8 10h4M8 13h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    customers: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="7" r="3" stroke="currentColor" stroke-width="1.5"/><path d="M4 17c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    addresses: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 17s-6-4.35-6-8a6 6 0 1112 0c0 3.65-6 8-6 8z" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="9" r="2" stroke="currentColor" stroke-width="1.5"/></svg>`,
    stock: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 14l4-4 3 3 4-4 3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 3v14h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    movements: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M4 10h12M12 6l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    reset: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M4 10a6 6 0 111.8 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M4 14v-4h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    import: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 3v9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.5 8.5L10 12l3.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 14h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    benefice: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 3v14M14 6.5C14 5.12 12.21 4 10 4S6 5.12 6 6.5 7.79 9 10 9s4 1.12 4 2.5S12.21 13 10 13s-4-1.12-4-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  }
  return icons[name] || icons.dashboard
}
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-width);
  height: 100vh;
  background:
    radial-gradient(320px 220px at 20% 0%, rgba(246, 194, 26, 0.15), transparent 60%),
    linear-gradient(180deg, #121316 0%, var(--sidebar-bg) 100%);
  display: flex;
  flex-direction: column;
  transition: width var(--transition-base);
  overflow: hidden;
  position: relative;
  z-index: 100;
  flex-shrink: 0;
  padding: 0; /* On gère le padding dans les conteneurs internes */
  border-right: 1px solid rgba(0, 0, 0, 0.4);
  box-shadow: 10px 0 30px rgba(0, 0, 0, 0.3);
}

.sidebar.collapsed {
  width: var(--sidebar-collapsed-width);
}

/* Brand */
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 24px 20px;
  min-height: 84px;
}

.brand-icon {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #111111;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 20px -8px rgba(246, 194, 26, 0.4);
}

.brand-icon rect {
  fill: var(--sidebar-accent);
}

.brand-icon path {
  stroke: #111111;
}

.brand-text {
  display: flex;
  flex-direction: column;
  white-space: nowrap;
}

.brand-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--sidebar-text);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.brand-sub {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
  letter-spacing: 0.05em;
  opacity: 0.7;
}

/* Sidebar Search */
.sidebar-search {
  padding: 0 16px 16px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  transition: all var(--transition-fast);
}

.search-box:focus-within {
  background: rgba(246, 194, 26, 0.04);
  border-color: rgba(246, 194, 26, 0.4);
}

.search-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-input {
  border: none;
  outline: none;
  background: transparent;
  color: var(--sidebar-text);
  width: 100%;
  font-size: 13px;
}

.search-input::placeholder {
  color: rgba(255, 255, 255, 0.3);
}

/* Navigation */
.nav {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 0 12px 20px;
}

/* Custom Scrollbar for Nav */
.nav::-webkit-scrollbar {
  width: 4px;
}
.nav::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 10px;
}

.nav-group {
  margin-bottom: 24px;
}

.nav-group-label {
  display: block;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.15em;
  padding: 0 12px 8px;
  text-transform: uppercase;
  opacity: 0.6;
}

.nav-group-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.08);
  margin: 12px 10px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 4px;
  border-radius: var(--radius-md);
  color: rgba(255, 255, 255, 0.7);
  transition: all var(--transition-fast);
  text-decoration: none;
  border: 1px solid transparent;
}

.nav-item:hover:not(.disabled) {
  background: rgba(255, 255, 255, 0.06);
  color: #ffffff;
}

.nav-item.active {
  background: var(--sidebar-accent);
  color: #111111;
  font-weight: 600;
  box-shadow: 0 8px 16px -6px rgba(246, 194, 26, 0.3);
}

.nav-item.disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.nav-icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-label {
  font-size: 13px;
  flex: 1;
}

.nav-active-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #111111;
}

/* Sidebar Footer & User Section */
.sidebar-footer {
  margin-top: auto;
  padding: 16px;
  background: rgba(0, 0, 0, 0.15);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.user-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: var(--radius-lg);
}

.user-section--collapsed {
  padding: 8px;
  justify-content: center;
}

.user-info-main {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #111111;
  color: var(--sidebar-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
  flex-shrink: 0;
  border: 1px solid rgba(246, 194, 26, 0.2);
}

.user-details {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.user-email {
  font-size: 12px;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-role {
  font-size: 10px;
  color: var(--text-muted);
  opacity: 0.8;
}

.btn-logout-icon {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.4);
  padding: 6px;
  cursor: pointer;
  transition: all var(--transition-fast);
  border-radius: 6px;
  box-shadow: none;
}

.btn-logout-icon:hover {
  background: rgba(240, 107, 107, 0.1);
  color: #f06b6b;
  transform: none;
}

/* Collapse toggle */
.collapse-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.2);
  color: rgba(255, 255, 255, 0.5);
  font-size: 12px;
  font-weight: 500;
  transition: all var(--transition-fast);
  width: 100%;
  justify-content: flex-start;
  box-shadow: none;
}

.collapse-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.15);
  transform: none;
}

.collapse-btn svg {
  transition: transform var(--transition-base);
}

/* Text fade transition */
.fade-text-enter-active {
  transition: opacity var(--transition-fast);
}
.fade-text-leave-active {
  transition: opacity 80ms;
}
.fade-text-enter-from,
.fade-text-leave-to {
  opacity: 0;
}
</style>
