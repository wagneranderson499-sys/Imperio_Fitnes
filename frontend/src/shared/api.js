// Cliente compartilhado: sessão HttpOnly e CSRF, sem credenciais locais.
import {slowStart, slowEnd} from './toast.js';
export class ApiError extends Error {
  constructor(status, detail) { super(detail); this.status = status; }
}
export async function api(path, {method = 'GET', body, headers = {}} = {}) {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Rota inválida');
  method = method.toUpperCase();
  const h = new Headers(headers);
  if (!['GET','HEAD','OPTIONS'].includes(method)) {
    const csrf = await api('/auth/csrf');
    h.set(csrf.headerName, csrf.token);
  }
  if (body !== undefined && !(body instanceof FormData)) {
    h.set('Content-Type','application/json');
    body = JSON.stringify(body);
  }
  let response;
  slowStart();
  try {
    response = await fetch('/api' + path, {method, body, headers:h, credentials:'include', cache:'no-store'});
  } catch {
    throw new ApiError(0, 'Não consegui falar com o servidor. Confira a internet e tente de novo.');
  } finally {
    slowEnd();
  }
  const data = response.status === 204 ? null : await response.json().catch(()=>null);
  if (!response.ok) throw new ApiError(response.status, data?.detail || 'Falha na solicitação (' + response.status + ')');
  return data;
}
export async function list(path) {
  const items = [];
  for(let page=0;page<=10000;page++){
    const data=await api(path+(path.includes('?')?'&':'?')+'size=100&page='+page);
    if(Array.isArray(data)) return data;
    items.push(...data.items);
    if(!data.items.length || items.length>=data.total) return items;
  }
  throw new Error('Limite de paginação excedido');
}
export const login = (email, senha, admin=false) => api(admin?'/auth/admin/login':'/auth/login',{method:'POST',body:{email,senha}});
export const logout = () => api('/auth/logout',{method:'POST'});
export const identity = () => api('/auth/me');
