<template>
	<div class="import-progress">
		<div class="progress-header">
			<span class="progress-title">Progression</span>
			<span class="progress-percent">{{ percentage }}%</span>
		</div>

		<div class="progress-bar">
			<div class="progress-bar-fill" :style="{ width: percentage + '%' }"></div>
		</div>

		<div class="progress-meta">
			<span>Etape: {{ progress.currentStep || '-' }}</span>
			<span>Item: {{ progress.currentItem || '-' }}</span>
			<span>{{ progress.processedItems || 0 }}/{{ progress.totalItems || 0 }}</span>
		</div>
	</div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
	progress: {
		type: Object,
		default: () => ({
			currentStep: '',
			currentItem: '',
			percentage: 0,
			totalItems: 0,
			processedItems: 0,
		}),
	},
})

const percentage = computed(() => {
	const value = Number(props.progress?.percentage || 0)
	if (Number.isNaN(value)) {
		return 0
	}
	return Math.min(100, Math.max(0, value))
})
</script>

<style scoped>
.import-progress {
	border: 1px solid var(--border);
	background: var(--surface);
	border-radius: var(--radius-sm);
	padding: 16px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.progress-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	font-size: 11px;
	font-weight: 600;
	color: var(--text);
	text-transform: uppercase;
	letter-spacing: 0.12em;
}

.progress-bar {
	width: 100%;
	height: 6px;
	background: var(--bg);
	border-radius: var(--radius-full);
	overflow: hidden;
}

.progress-bar-fill {
	height: 100%;
	background: var(--accent);
	border-radius: var(--radius-full);
	transition: width var(--transition-base);
}

.progress-meta {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	font-size: 11px;
	color: var(--text-muted);
}
</style>
