import {
  listResourceIds,
  requestXml,
  parseResourceIds,
  deleteResourceItem,
  listProductImages,
  deleteProductImage,
  listCategoryIdsForDeletion,
} from './apiClient'
import { asArray, readAttr, readText, xmlToJson } from '../../utils/xml'
import { GDPR_ANONYMOUS_EMAIL } from '../../config/guestUser'

// Ordre de suppression : dépendances d'abord, entités racines en dernier.
const RESET_STEPS = [
  { key: 'orders',           label: 'Commandes' },
  { key: 'carts',            label: 'Paniers' },
  { key: 'stock_movements',  label: 'Mouvements de stock' },
  { key: 'combinations',     label: 'Déclinaisons' },
  { key: 'images',           label: 'Images produits' },
  { key: 'products',         label: 'Produits' },
  { key: 'categories',       label: 'Catégories' },
  { key: 'customers',        label: 'Clients' },
  { key: 'addresses',        label: 'Adresses' },
  { key: 'suppliers',        label: 'Fournisseurs' },
  { key: 'manufacturers',    label: 'Marques' },
]

// Suppression générique : liste les IDs, filtre les protégés, supprime un par un.
// Gère 404 (déjà supprimé = succès), 405 (DELETE non supporté = skip + warn).
const cleanEntities = async (endpoint, opts = {}) => {
  const { protectedIds = [], onProgress, onLog, signal } = opts

  const ids = await listResourceIds(endpoint, { signal })
  const toDelete = ids.filter((id) => !protectedIds.map(String).includes(String(id)))
  const total = toDelete.length
  let deleted = 0
  let errors = 0

  onProgress?.(0, total)

  for (const id of toDelete) {
    if (signal?.aborted) break

    try {
      await deleteResourceItem(endpoint, id, { signal })
      deleted++
    } catch (err) {
      const status = err?.httpStatus
      if (status === 404) {
        // Déjà supprimé par cascade PrestaShop — on compte comme succès.
        deleted++
      } else if (status === 405) {
        // DELETE non supporté par l'API pour cette ressource.
        onLog?.(`⚠️ ${endpoint}/${id}: DELETE non supporté (405), ignoré`, 'warn')
      } else {
        errors++
        onLog?.(`❌ ${endpoint}/${id}: ${err?.message || err}`, 'error')
      }
    }

    onProgress?.(deleted + errors, total)
  }

  return { total, deleted, errors }
}

// Les images produit utilisent un endpoint hierarchique en PS 8.x :
// Listing via /api/products/{id_product} (associations images)
// DELETE /api/images/products/{id_product}/{id_image}
const cleanImages = async (opts = {}) => {
  const { onProgress, onLog, signal } = opts

  const productIds = await listResourceIds('products', { signal })
  const composites = []

  for (const pid of productIds) {
    const imgs = await listProductImages(pid, { signal })
    composites.push(...imgs)
  }

  const total = composites.length
  let deleted = 0
  let errors = 0

  onProgress?.(0, total)

  for (const compositeId of composites) {
    if (signal?.aborted) break

    try {
      await deleteProductImage('images', compositeId, { signal })
      deleted++
    } catch (err) {
      const status = err?.httpStatus
      if (status === 404) {
        deleted++
      } else {
        errors++
        onLog?.(`❌ image ${compositeId}: ${err?.message || err}`, 'error')
      }
    }

    onProgress?.(deleted + errors, total)
  }

  return { total, deleted, errors }
}

// Les catégories PrestaShop utilisent un arbre nested-set (nleft/nright).
// Des suppressions concurrentes corrompent l'arbre → 500 sur les produits ensuite.
// On supprime séquentiellement les catégories de profondeur > 1 (feuilles avant parents).
const cleanCategories = async (opts = {}) => {
  const { onProgress, onLog, signal } = opts

  let ids
  try {
    // Protection robuste : exclut automatiquement Root (depth 0) et Home (depth 1)
    // quelle que soit leur ID dans cette installation PrestaShop.
    ids = await listCategoryIdsForDeletion({ signal })
  } catch {
    // Repli sur liste complète avec protection par ID en dur.
    const all = await listResourceIds('categories', { signal })
    ids = all.filter((id) => !['1', '2'].includes(String(id)))
  }

  const total = ids.length
  let deleted = 0
  let errors = 0

  onProgress?.(0, total)

  for (const id of ids) {
    if (signal?.aborted) break

    try {
      await deleteResourceItem('categories', id, { signal })
      deleted++
    } catch (err) {
      const status = err?.httpStatus
      if (status === 404) {
        deleted++
      } else if (status === 405) {
        onLog?.(`⚠️ catégorie/${id}: DELETE non supporté (405), ignoré`, 'warn')
      } else {
        errors++
        onLog?.(`❌ catégorie/${id}: ${err?.message || err}`, 'error')
      }
    }

    onProgress?.(deleted + errors, total)
  }

  return { total, deleted, errors }
}

// Liste les IDs de mouvements de stock.
// ⚠️ Le WS expose la ressource « stock_movements » mais renvoie les nœuds
// XML <stock_mvts><stock_mvt> (nommage legacy StockMvt). parseResourceIds()
// générique cherche prestashop.stock_movements → toujours vide. On parse
// donc explicitement le bon nœud.
const listStockMovementIds = async (signal) => {
  const PAGE = 1000
  let offset = 0
  const ids = []
  while (true) {
    const xmlText = await requestXml(
      `stock_movements?display=[id]&limit=${offset},${PAGE}`,
      { signal }
    )
    const json = xmlToJson(xmlText)
    const nodes = asArray(json?.prestashop?.stock_mvts?.stock_mvt)
    for (const n of nodes) {
      const id = readText(n?.id) || readAttr(n, 'id')
      if (id) ids.push(String(id))
    }
    if (nodes.length < PAGE) break
    offset += PAGE
  }
  return ids
}

// Supprime TOUS les mouvements de stock (ps_stock_mvt) via le WS natif.
// DELETE /api/stock_movements/{id} fonctionne (vérifié, HTTP 200), de même
// que le DELETE en lot /api/stock_movements/?id=[a,b,...].
const cleanStockMovements = async (opts = {}) => {
  const { onProgress, onLog, signal } = opts

  if (signal?.aborted) {
    return { total: 0, deleted: 0, errors: 0 }
  }

  let ids = []
  try {
    ids = await listStockMovementIds(signal)
  } catch (err) {
    onLog?.(`❌ Mouvements de stock (listing): ${err?.message || err}`, 'error')
    return { total: 0, deleted: 0, errors: 1 }
  }

  const total = ids.length
  let deleted = 0
  let errors = 0
  onProgress?.(0, total)

  // Suppression en lot (rapide) ; repli per-id si un lot échoue.
  const CHUNK = 50
  for (let i = 0; i < ids.length; i += CHUNK) {
    if (signal?.aborted) break
    const chunk = ids.slice(i, i + CHUNK)
    try {
      await requestXml(`stock_movements/?id=[${chunk.join(',')}]`, {
        method: 'DELETE',
        signal,
      })
      deleted += chunk.length
    } catch (bulkErr) {
      // Repli : suppression individuelle.
      for (const id of chunk) {
        if (signal?.aborted) break
        try {
          await deleteResourceItem('stock_movements', id, { signal })
          deleted++
        } catch (err) {
          if (err?.httpStatus === 404) {
            deleted++
          } else {
            errors++
            onLog?.(`❌ stock_movements/${id}: ${err?.message || err}`, 'error')
          }
        }
      }
    }
    onProgress?.(deleted + errors, total)
  }

  return { total, deleted, errors }
}

// Exécute une étape selon son type.
const runStep = (step, opts) => {
  switch (step.key) {
    case 'images':
      return cleanImages(opts)
    case 'categories':
      return cleanCategories(opts)
    case 'stock_movements':
      return cleanStockMovements(opts)
    default:
      return cleanEntities(step.key, opts)
  }
}

// Récupère les IDs d'adresses d'un client à partir de son ID customer.
const fetchCustomerAddressIds = async (customerId, signal) => {
  try {
    const xmlText = await requestXml(
      `addresses?display=[id]&filter[id_customer]=[${customerId}]`,
      { signal }
    )
    return parseResourceIds('addresses', xmlText)
  } catch {
    return []
  }
}

// Résout l'ID du compte GDPR anonyme (anonymous@psgdpr.com) par son email.
// L'ID est variable selon l'installation PrestaShop.
const fetchGdprAnonymousCustomerId = async (signal) => {
  try {
    const xmlText = await requestXml(
      `customers?display=[id]&filter[email]=[${GDPR_ANONYMOUS_EMAIL}]`,
      { signal }
    )
    const ids = parseResourceIds('customers', xmlText)
    return ids[0] ?? null
  } catch {
    return null
  }
}

// Lance la réinitialisation complète en séquence.
// Callbacks : onStepStart(step, index, total), onStepProgress(step, done, total),
//             onStepDone(step, result, index, total), onLog(message, level)
const runReset = async (callbacks = {}) => {
  const { onStepStart, onStepProgress, onStepDone, onLog } = callbacks
  const controller = new AbortController()
  const { signal } = controller
  const results = []

  const cancel = () => controller.abort()

  const execute = async () => {
    // Pré-charger les IDs à protéger : compte GDPR anonyme + ses adresses.
    const gdprCustomerId = await fetchGdprAnonymousCustomerId(signal).catch(() => null)
    const gdprAddressIds = gdprCustomerId
      ? await fetchCustomerAddressIds(gdprCustomerId, signal).catch(() => [])
      : []

    const protectedCustomerIds = gdprCustomerId ? [gdprCustomerId] : []
    const protectedAddrIds     = [...gdprAddressIds]

    onLog?.(
      gdprCustomerId
        ? `🔒 Protégé : client #${gdprCustomerId} (GDPR anonyme)` +
          (protectedAddrIds.length ? ` + ${protectedAddrIds.length} adresse(s)` : '')
        : '⚠️ Compte GDPR anonyme introuvable — aucun client protégé',
      'info'
    )

    for (let i = 0; i < RESET_STEPS.length; i++) {
      const step = RESET_STEPS[i]

      if (signal.aborted) break

      onStepStart?.(step, i, RESET_STEPS.length)
      onLog?.(`⏳ ${step.label}...`, 'info')

      // IDs à ne jamais supprimer selon le type d'entité
      const protectedIds =
        step.key === 'customers' ? protectedCustomerIds :
        step.key === 'addresses' ? protectedAddrIds :
        []

      let result
      try {
        result = await runStep(step, {
          onProgress: (done, total) => onStepProgress?.(step, done, total),
          onLog,
          signal,
          protectedIds,
        })
        const summary = `${result.deleted} supprimé(s)${result.errors ? `, ${result.errors} erreur(s)` : ''}`
        onLog?.(`✅ ${step.label}: ${summary}`, result.errors ? 'warn' : 'info')
        results.push({ ...step, ...result, status: result.errors > 0 ? 'partial' : 'ok' })
      } catch (err) {
        const message = err?.message || String(err)
        onLog?.(`❌ ${step.label}: ${message}`, 'error')
        results.push({ ...step, total: 0, deleted: 0, errors: 1, status: 'error', message })
      }

      onStepDone?.(results[results.length - 1], i, RESET_STEPS.length)
    }

    return results
  }

  return { execute, cancel }
}

export { RESET_STEPS, runReset, cleanEntities }
