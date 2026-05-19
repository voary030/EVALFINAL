<template>
	<div class="file-uploader">
		<div class="file-uploader-header">
			<span class="file-title">{{ title }}</span>
			<span class="file-name" :class="{ empty: !selectedName }">
				{{ selectedName || 'Aucun fichier' }}
			</span>
		</div>

		<label class="file-button">
			<input class="file-input" type="file" :accept="accept" @change="onFileChange" />
			<span>Choisir un fichier</span>
		</label>
	</div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
	title: {
		type: String,
		default: 'Fichier',
	},
	accept: {
		type: String,
		default: '',
	},
})

const emit = defineEmits(['file-selected'])

const selectedName = ref('')

const onFileChange = (event) => {
	const file = event.target.files && event.target.files[0]
	if (!file) {
		selectedName.value = ''
		emit('file-selected', null)
		return
	}

	selectedName.value = file.name
	emit('file-selected', file)
}
</script>

<style scoped>
.file-uploader {
	border: 1px solid var(--border);
	background: var(--surface);
	border-radius: var(--radius-sm);
	padding: 14px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.file-uploader-header {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.file-title {
	font-size: 11px;
	font-weight: 600;
	color: var(--text);
	text-transform: uppercase;
	letter-spacing: 0.12em;
}

.file-name {
	font-size: 11px;
	color: var(--text-muted);
}

.file-name.empty {
	opacity: 0.7;
}

.file-button {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	align-self: flex-start;
	background: var(--bg);
	border: 1px solid var(--border);
	border-radius: var(--radius-sm);
	padding: 6px 10px;
	color: var(--text);
	font-size: 10px;
	cursor: pointer;
	transition: all var(--transition-fast);
	text-transform: uppercase;
	letter-spacing: 0.12em;
}

.file-button:hover {
	background: var(--surface-hover);
	border-color: var(--accent-border);
}

.file-input {
	display: none;
}
</style>
