// Cliente do servidor da Império Fitness para o app. O login guarda um token no cofre do celular
// (Keychain no iPhone, Keystore no Android) e cada pedido manda "Authorization: Bearer".
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const extra = Constants.expoConfig?.extra || {};
export const API_URL = extra.apiUrl || 'https://imperio-fitness-backend.onrender.com/api';
export const SITE_URL = extra.siteUrl || 'https://imperio-fitnes.onrender.com';

const KEY = 'imperio.token';
let token = null;
let onUnauthorized = () => {};

export class ApiError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
  }
}

export async function loadToken() {
  try {
    token = await SecureStore.getItemAsync(KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(value) {
  token = value;
  if (value) await SecureStore.setItemAsync(KEY, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
  else await SecureStore.deleteItemAsync(KEY).catch(() => {});
}

export const hasToken = () => !!token;
export const authHeaders = () => (token ? { Authorization: 'Bearer ' + token } : {});
export const setUnauthorizedHandler = fn => {
  onUnauthorized = fn;
};

/** Servidor dormindo (plano do Render) ou sem internet: vale tentar de novo daqui a pouco. */
export const retryable = e => e?.status === 0 || Number(e?.status) >= 500;

export async function api(path, { method = 'GET', body, timeout = 30000 } = {}) {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Rota inválida');
  const headers = { Accept: 'application/json', 'X-Imperio-App': '1', ...authHeaders() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      credentials: 'omit',
    });
  } catch {
    throw new ApiError(0, 'Não consegui falar com o servidor. Confira a internet e tente de novo.');
  } finally {
    clearTimeout(timer);
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/app/login')) onUnauthorized();
    throw new ApiError(response.status, data?.detail || 'Falha na solicitação (' + response.status + ')');
  }
  return data;
}

export const post = (path, body = {}) => api(path, { method: 'POST', body });
export const put = (path, body) => api(path, { method: 'PUT', body });
export const patch = (path, body) => api(path, { method: 'PATCH', body });

/** Lista paginada do servidor ({items,total}) ou lista simples. */
export async function list(path) {
  const items = [];
  for (let page = 0; page <= 200; page++) {
    const data = await api(path + (path.includes('?') ? '&' : '?') + 'size=100&page=' + page);
    if (Array.isArray(data)) return data;
    items.push(...(data?.items || []));
    if (!data?.items?.length || items.length >= data.total) return items;
  }
  return items;
}

/** Foto de exercício: da academia (pede login), de outro site (https) ou do site da academia. */
export function imageSource(media) {
  if (!media) return null;
  if (media.kind === 'midia') return { uri: API_URL + '/me/midias/' + media.id, headers: authHeaders() };
  if (media.kind === 'url') return { uri: media.url };
  if (media.kind === 'site') return { uri: SITE_URL + media.path };
  return null;
}

/** Envia a foto de perfil (JPEG já reduzido no celular). */
export async function uploadProfilePhoto(uri) {
  const form = new FormData();
  form.append('arquivo', { uri, name: 'foto.jpg', type: 'image/jpeg' });
  let response;
  try {
    response = await fetch(API_URL + '/me/foto', { method: 'PUT', headers: { Accept: 'application/json', 'X-Imperio-App': '1', ...authHeaders() }, body: form });
  } catch {
    throw new ApiError(0, 'Não consegui falar com o servidor. Confira a internet e tente de novo.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 401) onUnauthorized();
    throw new ApiError(response.status, data?.detail || 'Não foi possível enviar a foto agora.');
  }
}
