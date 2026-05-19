<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '../../composables/auth/useAuth'

const route = useRoute()
const { store, logout } = useAuth()

const props = defineProps({
  placement: {
    type: String,
    default: 'header',
  },
})

const adminEmail = computed(() => store.adminSession?.email || 'Admin')

const handleLogout = async () => {
  await logout()
}

const breadcrumb = computed(() => {
  const map = {
    '/dashboard': ['Dashboard'],
    '/orders': ['Ventes', 'Commandes'],
    '/reset': ['Maintenance', 'Reinitialisation'],
    '/import': ['Catalogue', 'Import Wizard'],
  }
  return map[route.path] || ['Dashboard']
})
</script>

<template>
  <header class="header" :class="placement">
    <div class="header-left">
      <div class="breadcrumb">
        <span class="breadcrumb-home">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 8.5l6-5.5 6 5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M3.5 7.5V13a1 1 0 001 1h7a1 1 0 001-1V7.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </span>
        <template v-for="(crumb, idx) in breadcrumb" :key="idx">
          <svg class="breadcrumb-sep" width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M5 3l4 4-4 4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span :class="idx === breadcrumb.length - 1 ? 'breadcrumb-current' : 'breadcrumb-parent'">
            {{ crumb }}
          </span>
        </template>
      </div>
    </div>

    <div class="header-right">
      <!-- Search -->
      <div class="search-box">
        <svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.5"/>
          <path d="M11 11l3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <input type="text" placeholder="Rechercher..." class="search-input" id="global-search" />
        <kbd class="search-kbd">⌘K</kbd>
      </div>

      <!-- Notifications -->
      <button class="header-btn" id="notifications-btn" title="Notifications">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M10 2a5 5 0 00-5 5v3l-1.5 2.5h13L15 10V7a5 5 0 00-5-5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M8 15.5a2 2 0 004 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <span class="notification-badge">3</span>
      </button>

      <!-- User -->
      <div class="user-area" id="user-menu">
        <div class="user-avatar">
          <span>A</span>
        </div>
        <div class="user-info">
          <span class="user-name">{{ adminEmail }}</span>
          <span class="user-role">Administrateur</span>
        </div>
      </div>

      <button class="logout-btn" type="button" @click="handleLogout">
        <span>Deconnexion</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.header {
  height: var(--header-height);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(246, 243, 233, 0.9)), var(--surface);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  flex-shrink: 0;
}

.header.sidebar {
  width: var(--sidebar-width);
  height: 100vh;
  flex-direction: column;
  align-items: stretch;
  justify-content: space-between;
  padding: 16px 12px;
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
  border-right: 1px solid rgba(0, 0, 0, 0.4);
  border-bottom: none;
  gap: 16px;
}

/* Breadcrumb */
.header-left {
  display: flex;
  align-items: center;
}

.header.sidebar .header-left {
  align-items: flex-start;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.header.sidebar .breadcrumb {
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
}

.header.sidebar .breadcrumb-home,
.header.sidebar .breadcrumb-sep,
.header.sidebar .breadcrumb-parent {
  display: none;
}

.header.sidebar .breadcrumb-current {
  font-size: 14px;
  color: var(--sidebar-text);
}

.breadcrumb-home {
  color: var(--text-muted);
  display: flex;
  align-items: center;
}

.breadcrumb-sep {
  color: var(--text-muted);
  opacity: 0.5;
}

.breadcrumb-parent {
  color: var(--text-muted);
}

.breadcrumb-current {
  color: var(--text);
  font-weight: 600;
}

/* Right side */
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header.sidebar .header-right {
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
}

/* Search */
.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 7px 12px;
  transition: all var(--transition-fast);
  min-width: 220px;
}

.header.sidebar .search-box {
  width: 100%;
  min-width: 0;
}

.header.sidebar .search-kbd {
  display: none;
}

.header.sidebar .search-box,
.header.sidebar .header-btn {
  display: none;
}

.search-box:focus-within {
  border-color: var(--accent-border);
  box-shadow: 0 0 0 3px var(--accent-light);
}

.search-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-input {
  border: none;
  outline: none;
  background: transparent;
  color: var(--text);
  width: 100%;
  font-size: 13px;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.search-kbd {
  font-size: 11px;
  font-family: inherit;
  color: var(--text-muted);
  background: var(--surface-hover);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 1px 6px;
  line-height: 1.5;
  flex-shrink: 0;
}

/* Header button */
.header-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  transition: all var(--transition-fast);
}

.header.sidebar .header-btn {
  width: 100%;
  justify-content: flex-start;
  padding: 0 10px;
}

.header-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.notification-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  background: var(--danger);
  color: white;
  font-size: 10px;
  font-weight: 700;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

/* User area */
.user-area {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px 6px 6px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background var(--transition-fast);
  margin-left: 4px;
}

.header.sidebar .user-area {
  width: 100%;
  margin-left: 0;
}

.user-area:hover {
  background: var(--surface-hover);
}

.user-avatar {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-md);
  background: #111111;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  font-weight: 700;
  font-size: 14px;
  flex-shrink: 0;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.3;
}

.user-role {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.3;
}

.header.sidebar .user-name {
  color: var(--sidebar-text);
}

.header.sidebar .user-role {
  color: rgba(255, 255, 255, 0.65);
}

.header.sidebar .user-area:hover {
  background: rgba(255, 255, 255, 0.08);
}

.header.sidebar .logout-btn {
  background: rgba(246, 194, 26, 0.18);
  color: var(--sidebar-accent);
}

.logout-btn {
  height: 36px;
  padding: 0 14px;
  border-radius: var(--radius-md);
  background: rgba(246, 194, 26, 0.18);
  color: #111111;
  font-size: 12px;
  font-weight: 600;
  transition: all var(--transition-fast);
}

.header.sidebar .logout-btn {
  width: 100%;
}

.logout-btn:hover {
  background: var(--accent);
  color: #111111;
}

@media (max-width: 768px) {
  .search-box {
    display: none;
  }
  .user-info {
    display: none;
  }
}
</style>
