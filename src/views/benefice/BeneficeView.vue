<script setup>
// BeneficeView — page complète dédiée à la fonctionnalité Bénéfice.
//
// ⚠️ Non branchée à l'application pour le moment.
// Voir docs/benefice-integration.md pour les étapes de branchement.

import { computed } from 'vue'
import { BeneficeSummary } from '../../components/benefice'
import { useBenefice } from '../../composables/benefice'

const { total, formatCurrency } = useBenefice()

// Top 5 jours par bénéfice (calculé à partir des données déjà chargées dans le store).
const topDays = computed(() => {
  const byDay = total.value.byDay || {}
  return Object.entries(byDay)
    .map(([date, value]) => ({ date, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
})
</script>

<template>
  <div class="benefice-view">
    <header class="benefice-view__header">
      <div>
        <h1>Bénéfices</h1>
        <p class="benefice-view__desc">
          Suivi du bénéfice (vente − achat) sur la base des commandes PrestaShop.
        </p>
      </div>
    </header>

    <BeneficeSummary auto-fetch>
      <template #extras>
        <section v-if="topDays.length" class="benefice-view__top">
          <h2>Top 5 jours</h2>
          <ul class="benefice-view__top-list">
            <li v-for="day in topDays" :key="day.date">
              <span class="benefice-view__top-date">{{ day.date }}</span>
              <span class="benefice-view__top-value">{{ formatCurrency(day.value) }}</span>
            </li>
          </ul>
        </section>
      </template>
    </BeneficeSummary>
  </div>
</template>

<style scoped>
.benefice-view {
  max-width: 1100px;
  padding: 24px;
}

.benefice-view__header {
  margin-bottom: 24px;
}

.benefice-view__header h1 {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 6px;
}

.benefice-view__desc {
  color: var(--text-muted, #6b7280);
  font-size: 14px;
  margin: 0;
}

.benefice-view__top {
  margin-top: 18px;
  padding: 16px 20px;
  border: 1px solid var(--border, #e5e7eb);
  border-radius: var(--radius-lg, 12px);
  background: var(--surface, #fff);
}

.benefice-view__top h2 {
  font-size: 14px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted, #6b7280);
  margin: 0 0 12px;
}

.benefice-view__top-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.benefice-view__top-list li {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: var(--radius-md, 8px);
  background: var(--bg, #f9fafb);
  font-size: 13px;
}

.benefice-view__top-value {
  font-weight: 600;
}
</style>
