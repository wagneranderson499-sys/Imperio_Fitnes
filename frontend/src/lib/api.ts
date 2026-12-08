import { slowEnd, slowStart } from '../shared/toast.js';
const API = import.meta.env.VITE_API_URL || '/api';
// Mensagem que a pessoa entende, em vez de "API 409".
function friendly(status: number, detail?: string): string {
 if (detail) return detail;
 if (status === 0) return 'Não consegui falar com o servidor. Confira a internet e tente de novo.';
 if (status === 401) return 'Sua sessão expirou. Entre de novo para continuar.';
 if (status === 403) return 'Você não tem permissão para fazer isso.';
 if (status === 409) return 'Os dados mudaram enquanto você editava. Recarregue e tente de novo.';
 if (status >= 500) return 'O servidor teve um problema. Tente de novo em instantes.';
 return 'Não foi possível concluir (erro ' + status + ').';
}
export class ApiError extends Error {
 constructor(readonly status: number, readonly detail?: string) {
   super(friendly(status, detail));
 }
}
export async function api<T>(path:string, options:RequestInit={}):Promise<T>{
 const headers = new Headers(options.headers);
 if (options.body != null && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
   headers.set('Content-Type', 'application/json');
 }
 let response: Response;
 slowStart();
 try {
   response=await fetch(`${API}${path}`,{...options,credentials:'include',headers});
 } catch {
   throw new ApiError(0);
 } finally {
   slowEnd();
 }
 if(!response.ok) {
   const problem: unknown = await response.json().catch(() => undefined);
   const detail = problem && typeof problem === 'object' && 'detail' in problem && typeof problem.detail === 'string'
     ? problem.detail : undefined;
   throw new ApiError(response.status, detail);
 }
 if(response.status === 204) return undefined as T;
 return response.json() as Promise<T>;
}
