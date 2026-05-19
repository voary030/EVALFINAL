<template>
	<div class="import-log">
		<div class="log-header">
			<h4>Journal</h4>
			<span class="log-count">{{ logs.length }}</span>
		</div>

		<div v-if="logs.length" class="log-list">
			<div v-for="entry in logs" :key="entry.id" class="log-item" :class="'log-' + (entry.type || 'info')">
				<span class="log-time">{{ formatTime(entry.timestamp) }}</span>
				<span class="log-message">{{ entry.message }}</span>
			</div>
		</div>

		<div v-else class="log-empty">Aucun log pour le moment.</div>
	</div>
</template>

<script setup>
const props = defineProps({
	logs: {
		type: Array,
		default: () => [],
	},
})

const formatTime = (value) => {
	if (!value) {
		return ''
	}
	const date = new Date(value)
	if (Number.isNaN(date.getTime())) {
		return ''
	}
	return date.toLocaleTimeString()
}
</script>

<style scoped>
.import-log {
	border: 1px solid var(--border);
	background: var(--surface);
	border-radius: var(--radius-sm);
	padding: 16px;
}

.log-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 10px;
}

.log-header h4 {
	font-size: 11px;
	font-weight: 600;
	color: var(--text);
	text-transform: uppercase;
	letter-spacing: 0.12em;
}

.log-count {
	font-size: 10px;
	color: var(--text-muted);
	text-transform: uppercase;
	letter-spacing: 0.12em;
}

.log-list {
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-height: 220px;
	overflow: auto;
}

.log-item {
	display: flex;
	gap: 10px;
	padding: 6px 8px;
	border-radius: var(--radius-sm);
	background: var(--surface);
	border: 1px solid var(--border-light);
	font-size: 11px;
	color: var(--text-secondary);
}

.log-item.log-error {
	background: color-mix(in srgb, var(--danger) 8%, var(--surface));
	border-color: rgba(239, 68, 68, 0.25);
	color: var(--danger);
}

.log-item.log-success {
	background: color-mix(in srgb, var(--success) 8%, var(--surface));
	border-color: rgba(16, 185, 129, 0.25);
	color: var(--success);
}

.log-time {
	font-size: 10px;
	color: inherit;
	opacity: 0.7;
	min-width: 70px;
	text-transform: uppercase;
	letter-spacing: 0.08em;
}

.log-message {
	flex: 1;
	color: inherit;
	word-break: break-word;
}

.log-empty {
	font-size: 11.5px;
	color: var(--text-muted);
}
</style>
