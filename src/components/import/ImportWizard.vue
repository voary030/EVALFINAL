<template>
  <div class="import-page animate-fade-in">
    <!-- Header Contextuel -->
    <header class="import-header">
      <div class="header-main">
        <div class="title-with-badge">
          <span class="badge badge--yellow">System</span>
          <h1>Assistant d'Importation</h1>
        </div>
        <p class="import-desc">Synchronisez vos produits, déclinaisons, images et commandes de manière sécurisée.</p>
      </div>
      
      <!-- Stepper Nouveau Style -->
      <nav class="import-stepper">
        <div 
          v-for="(step, index) in steps" 
          :key="step.id"
          class="stepper-item"
          :class="{ 
            'is-active': currentStep === step.id, 
            'is-completed': step.completed 
          }"
        >
          <div class="stepper-circle">
            <span v-if="step.completed">✓</span>
            <span v-else>{{ index + 1 }}</span>
          </div>
          <span class="stepper-label">{{ step.label }}</span>
        </div>
      </nav>
    </header>

    <div class="wizard-container">
      <!-- Étape 1: Upload des fichiers -->
      <section v-if="currentStep === 'upload'" class="wizard-section">
        <div class="section-header">
          <div class="icon-box">📂</div>
          <div class="text-box">
            <h3>Configuration de la source</h3>
            <p>Déposez les fichiers CSV et l'archive ZIP des images pour débuter le traitement.</p>
          </div>
        </div>
        
        <div class="uploads-grid">
          <FileUploader 
            title="Produits (CSV)"
            accept=".csv"
            @file-selected="files.fichier1 = $event"
          />
          <FileUploader 
            title="Déclinaisons (CSV)"
            accept=".csv"
            @file-selected="files.fichier2 = $event"
          />
          <FileUploader 
            title="Commandes (CSV)"
            accept=".csv"
            @file-selected="files.fichier3 = $event"
          />
          <FileUploader 
            title="Images (ZIP)"
            accept=".zip"
            @file-selected="files.images = $event"
          />
        </div>

        <footer class="section-footer">
          <div class="requirements-hint">
            💡 Tous les fichiers sont requis pour garantir l'intégrité de la base de données.
          </div>
          <button class="btn-primary" type="button" :disabled="!allFilesSelected" @click="startImport">
            Analyser les données
          </button>
        </footer>
      </section>

      <!-- Étape 2: Confirmation et aperçu -->
      <section v-if="currentStep === 'preview'" class="wizard-section">
        <div class="section-header">
          <div class="icon-box">📋</div>
          <div class="text-box">
            <h3>Validation des données</h3>
            <p>Vérifiez que les données analysées correspondent à vos attentes avant l'injection.</p>
          </div>
        </div>
        
        <div class="preview-boundary">
          <DataPreview 
            :products="previewProducts"
            :variants="previewVariants"
            :orders="previewOrders"
          />
        </div>

        <footer class="section-footer split">
          <button class="btn-ghost" type="button" @click="goBack">Retour à l'upload</button>
          <button class="btn-success" type="button" @click="runImport">Démarrer l'importation</button>
        </footer>
      </section>

      <!-- Étape 3: Import en cours -->
      <section v-if="currentStep === 'importing'" class="wizard-section processing">
        <div v-if="importStore.status === 'rolling_back'" class="rollback-banner">
          <div class="spinner-small"></div>
          <span>Transaction échouée — Nettoyage automatique des données (Rollback)...</span>
        </div>

        <div class="processing-header" v-else>
          <div class="loader-wave">
            <span></span><span></span><span></span>
          </div>
          <h3>Injection en cours</h3>
          <p>Merci de ne pas fermer cette fenêtre pendant le processus.</p>
        </div>

        <ImportProgress :progress="importStore.progress" />
        <div class="log-container">
          <ImportLog :logs="importStore.logs" />
        </div>
      </section>

      <!-- Étape 4: Résultat -->
      <section v-if="currentStep === 'result'" class="wizard-section result">
        <div v-if="importStore.status === 'success'" class="final-state success">
          <div class="status-icon">🏆</div>
          <h2>Importation terminée</h2>
          <p>Le catalogue et l'historique ont été mis à jour avec succès.</p>
          
          <div class="stats-summary">
            <div class="stat-bubble">
              <span class="num">{{ importStore.results.products }}</span>
              <span class="lab">Produits</span>
            </div>
            <div class="stat-bubble">
              <span class="num">{{ importStore.results.combinations }}</span>
              <span class="lab">Déclinaisons</span>
            </div>
            <div class="stat-bubble">
              <span class="num">{{ importStore.results.images }}</span>
              <span class="lab">Images</span>
            </div>
            <div class="stat-bubble">
              <span class="num">{{ importStore.results.customers }}</span>
              <span class="lab">Clients</span>
            </div>
            <div class="stat-bubble">
              <span class="num">{{ importStore.results.orders }}</span>
              <span class="lab">Commandes</span>
            </div>
          </div>
        </div>

        <div v-else class="final-state error">
          <div class="status-icon">⚠️</div>
          <h2>Échec de la transaction</h2>
          <p>L'intégrité de votre boutique a été préservée grâce au rollback automatique.</p>
          <div class="error-log-box">
            <ImportLog :logs="importStore.logs" />
          </div>
        </div>

        <footer class="section-footer center">
          <button class="btn-primary" type="button" @click="resetImport">Nouvelle session</button>
          <button v-if="importStore.status === 'success'" class="btn-ghost" type="button" @click="$router.push('/orders')">Gérer les commandes</button>
        </footer>
      </section>
    </div>
  </div>
</template>


<script setup>
import { ref, computed, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useImportStore } from '../../stores/import'
import FileUploader from './FileUploader.vue'
import ImportProgress from './ImportProgress.vue'
import ImportLog from './ImportLog.vue'
import DataPreview from './DataPreview.vue'
import { parseFichier1, parseFichier2, parseFichier3 } from '../../services/import/csvParser'
import { runTransactionalImport } from '../../api/import'

const router = useRouter()
const importStore = useImportStore()
const logImport = (message, type) => importStore.addLog(message, type)

const files = reactive({
  fichier1: null,
  fichier2: null,
  fichier3: null,
  images: null
})

// Cache des contenus CSV lus une seule fois (réutilisés en preview ET en import).
const csvContents = reactive({
  fichier1: null,
  fichier2: null,
  fichier3: null,
})

const currentStep = ref('upload')
const previewProducts = ref([])
const previewVariants = ref([])
const previewOrders = ref([])

const steps = ref([
  { id: 'upload', label: 'Upload', completed: false },
  { id: 'preview', label: 'Aperçu', completed: false },
  { id: 'importing', label: 'Import', completed: false },
  { id: 'result', label: 'Résultat', completed: false }
])

const allFilesSelected = computed(() => {
  return files.fichier1 && files.fichier2 && files.fichier3 && files.images
})

const readFileAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = () => reject(reader.error || new Error('Lecture du fichier impossible'))
    reader.readAsText(file)
  })

const startImport = async () => {
  // Lecture parallèle, mise en cache pour réutilisation à l'import (évite la double lecture).
  const [content1, content2, content3] = await Promise.all([
    readFileAsText(files.fichier1),
    readFileAsText(files.fichier2),
    readFileAsText(files.fichier3),
  ])

  csvContents.fichier1 = content1
  csvContents.fichier2 = content2
  csvContents.fichier3 = content3

  previewProducts.value = parseFichier1(content1)
  previewVariants.value = parseFichier2(content2)
  previewOrders.value = parseFichier3(content3)

  steps.value[0].completed = true
  currentStep.value = 'preview'
}

const runImport = async () => {
  currentStep.value = 'importing'
  importStore.status = 'loading'
  importStore.clearLogs()

  // Réutilise le contenu déjà lu en phase preview ; relit uniquement si vidé.
  const ensureContent = async (cacheKey, fileKey) => {
    if (csvContents[cacheKey] != null) return csvContents[cacheKey]
    const content = await readFileAsText(files[fileKey])
    csvContents[cacheKey] = content
    return content
  }

  const [csvProduits, csvDeclinaisons, csvCommandes] = await Promise.all([
    ensureContent('fichier1', 'fichier1'),
    ensureContent('fichier2', 'fichier2'),
    ensureContent('fichier3', 'fichier3'),
  ])

  const onProgress = (step, item, processed, total) => {
    if (step === 'rollback') {
      importStore.status = 'rolling_back'
    }
    importStore.updateProgress(step, item, processed, total)
  }

  try {
    const results = await runTransactionalImport(
      { csvProduits, csvDeclinaisons, csvCommandes, zipImages: files.images },
      onProgress,
      logImport
    )

    importStore.results.products = results.products
    importStore.results.combinations = results.combinations
    importStore.results.images = results.images
    importStore.results.customers = results.customers
    importStore.results.orders = results.orders

    importStore.status = 'success'
    steps.value[2].completed = true
    currentStep.value = 'result'

  } catch (error) {
    importStore.status = 'error'
    if (!error.__logged) {
      importStore.addLog(`❌ ${error.message}`, 'error')
    }
    currentStep.value = 'result'
  }
}

const goBack = () => {
  steps.value[1].completed = false
  currentStep.value = 'upload'
}

const resetImport = () => {
  importStore.resetState()
  files.fichier1 = null
  files.fichier2 = null
  files.fichier3 = null
  files.images = null
  csvContents.fichier1 = null
  csvContents.fichier2 = null
  csvContents.fichier3 = null
  steps.value.forEach(step => step.completed = false)
  currentStep.value = 'upload'
}
</script>

<style scoped>
.import-page {
  padding: 10px;
  max-width: 1400px;
  margin: 0 auto;
}

/* Header & Stepper */
.import-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 30px;
  padding-bottom: 25px;
  border-bottom: 1px solid var(--border);
  gap: 30px;
}

.title-with-badge {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.badge--yellow {
  background: var(--accent);
  color: #111;
  padding: 4px 10px;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  border-radius: 4px;
  width: fit-content;
}

.import-desc {
  color: var(--text-muted);
  font-size: 14px;
  margin-top: 4px;
}

.import-stepper {
  display: flex;
  gap: 40px;
}

.stepper-item {
  display: flex;
  align-items: center;
  gap: 12px;
  opacity: 0.4;
  transition: opacity 0.3s ease;
}

.stepper-item.is-active, .stepper-item.is-completed {
  opacity: 1;
}

.stepper-circle {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 13px;
  color: var(--text-muted);
}

.is-active .stepper-circle {
  background: var(--accent);
  color: #111;
  border-color: var(--accent);
}

.is-completed .stepper-circle {
  background: var(--success);
  color: white;
  border-color: var(--success);
}

.stepper-label {
  font-size: 11px;
  text-transform: uppercase;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--text);
}

/* Section Common */
.wizard-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 30px;
}

.section-header {
  display: flex;
  gap: 20px;
  margin-bottom: 30px;
}

.icon-box {
  width: 48px;
  height: 48px;
  background: var(--bg);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.text-box h3 {
  font-size: 16px;
  font-weight: 800;
  margin-bottom: 4px;
}

.text-box p {
  color: var(--text-muted);
  font-size: 13px;
}

/* Upload Step */
.uploads-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
}

/* Footer Actions */
.section-footer {
  margin-top: 30px;
  padding-top: 25px;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.section-footer.split { justify-content: space-between; }
.section-footer.center { justify-content: center; gap: 20px; }

.requirements-hint {
  font-size: 12px;
  color: var(--text-muted);
  font-style: italic;
}

/* Buttons */
.btn-primary, .btn-success, .btn-ghost {
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.btn-primary { background: var(--accent); color: #111; }
.btn-primary:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(246, 194, 26, 0.2); }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-success { background: var(--success); color: white; }
.btn-success:hover { opacity: 0.9; transform: translateY(-2px); }

.btn-ghost { background: transparent; border-color: var(--border); color: var(--text); }
.btn-ghost:hover { background: var(--bg); border-color: var(--text); }

/* Processing & Result */
.wizard-section.processing { text-align: center; }

.processing-header { margin-bottom: 30px; }
.processing-header h3 { font-size: 20px; font-weight: 800; margin: 15px 0 5px; }

.rollback-banner {
  background: rgba(255, 107, 107, 0.1);
  border: 1px solid var(--danger);
  padding: 15px;
  border-radius: 8px;
  color: var(--danger);
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
  margin-bottom: 20px;
}

.final-state { text-align: center; padding: 40px 0; }
.status-icon { font-size: 60px; margin-bottom: 20px; }
.final-state h2 { font-size: 24px; font-weight: 800; margin-bottom: 10px; }
.final-state p { color: var(--text-muted); margin-bottom: 30px; }

.stats-summary {
  display: flex;
  justify-content: center;
  gap: 15px;
  flex-wrap: wrap;
}

.stat-bubble {
  background: var(--bg);
  border: 1px solid var(--border);
  padding: 15px 25px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  min-width: 120px;
}

.stat-bubble .num { font-size: 20px; font-weight: 800; color: var(--accent); }
.stat-bubble .lab { font-size: 10px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); margin-top: 4px; }

.error-log-box { text-align: left; max-width: 800px; margin: 0 auto; }

/* Loader Wave */
.loader-wave { display: flex; justify-content: center; gap: 5px; }
.loader-wave span { width: 8px; height: 8px; background: var(--accent); border-radius: 50%; animation: wave 1.2s infinite ease-in-out; }
.loader-wave span:nth-child(2) { animation-delay: 0.2s; }
.loader-wave span:nth-child(3) { animation-delay: 0.4s; }

@keyframes wave { 0%, 40%, 100% { transform: translateY(0); } 20% { transform: translateY(-10px); } }

@media (max-width: 1000px) {
  .import-header { flex-direction: column; align-items: flex-start; }
  .import-stepper { width: 100%; justify-content: space-between; gap: 10px; }
  .stepper-label { display: none; }
}
</style>