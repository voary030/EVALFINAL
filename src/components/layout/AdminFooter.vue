<template>
  <footer class="footer">
    <div class="footer-left">
      <span class="footer-copy">&copy; {{ new Date().getFullYear() }} PrestaShop Admin</span>
      <span class="footer-sep">·</span>
      <span class="footer-version">v1.0.0</span>
    </div>
    <div class="footer-right">
      <span class="api-status">
        <span class="status-dot"></span>
        API Connectée
      </span>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  height: 42px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(246, 243, 233, 0.9)), var(--surface);
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  flex-shrink: 0;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-muted);
}

.footer-sep {
  opacity: 0.4;
}

.footer-version {
  color: var(--text-muted);
  opacity: 0.7;
}

.footer-right {
  display: flex;
  align-items: center;
}

.api-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--success);
  font-weight: 500;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--success);
  animation: pulse 2s ease-in-out infinite;
}
</style>
