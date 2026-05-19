// api/orderState.js
// Client de l'endpoint PHP custom (ExistingApp) order_state.php :
// changement d'état manuel d'une commande — livrer (4) / annuler (6).
//
// Appelé en ABSOLU (hors proxy Vite) car order_state.php est à la racine
// /PRESTASHOP et n'est pas couvert par les règles de proxy (/PRESTASHOP/api, /PRESTASHOP/index.php).
// L'endpoint renvoie les en-têtes CORS pour http://localhost:5173|5174.

import axios from 'axios'
import { readEnv, getWebserviceEnv } from '../config/runtimeEnv'

const resolveEndpointUrl = () => {
  // VITE_API_URL = http://localhost/PRESTASHOP/api  →  http://localhost/PRESTASHOP/order_state.php
  const apiUrl = readEnv('VITE_API_URL')
  if (apiUrl) {
    return apiUrl.replace(/\/+$/, '').replace(/\/api$/, '') + '/order_state.php'
  }
  // Repli : déduire depuis l'origine courante.
  return `${window.location.origin}/PRESTASHOP/order_state.php`
}

// L'endpoint renvoie du XML façon PrestaShop :
// <prestashop><response><success>true</success>…</response></prestashop>
const parseXmlResponse = (xmlText) => {
  const doc = new DOMParser().parseFromString(String(xmlText || ''), 'application/xml')
  if (doc.querySelector('parsererror')) {
    throw new Error('Réponse XML invalide.')
  }
  const node = doc.querySelector('response') || doc.documentElement
  const result = {}
  for (const child of Array.from(node?.children || [])) {
    result[child.tagName] = child.textContent
  }
  return {
    ...result,
    success: result.success === 'true',
    old_state: result.old_state != null ? Number(result.old_state) : undefined,
    new_state: result.new_state != null ? Number(result.new_state) : undefined,
    movements_created: Number(result.movements_created || 0),
  }
}

const postOrderState = async ({ idOrder, action }) => {
  const { apiKey } = getWebserviceEnv()
  const url = resolveEndpointUrl()

  const { data } = await axios.post(
    url,
    { id_order: Number(idOrder), action },
    {
      responseType: 'text',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/xml',
        Authorization: `Basic ${btoa(`${apiKey}:`)}`,
      },
    }
  )

  const parsed = parseXmlResponse(data)
  if (!parsed.success) {
    throw new Error(parsed.error || `Échec du changement d'état (${action}).`)
  }
  return parsed
}

/** Passe la commande en "Livré" (id_order_state = 4). */
export function deliverOrder(idOrder) {
  return postOrderState({ idOrder, action: 'livrer' })
}

/** Passe la commande en "Annulé" (id_order_state = 6) — le cœur PS restocke. */
export function cancelOrder(idOrder) {
  return postOrderState({ idOrder, action: 'annuler' })
}
