const API = import.meta.env.VITE_API_URL || '/api';
export class ApiError extends Error {
 constructor(readonly status: number, readonly detail?: string) {
   super(`API ${status}`);
 }
}
export async function api<T>(path:string, options:RequestInit={}):Promise<T>{
 const headers = new Headers(options.headers);
 if (options.body != null && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
   headers.set('Content-Type', 'application/json');
 }
 const response=await fetch(`${API}${path}`,{...options,credentials:'include',headers});
 if(!response.ok) {
   const problem: unknown = await response.json().catch(() => undefined);
   const detail = problem && typeof problem === 'object' && 'detail' in problem && typeof problem.detail === 'string'
     ? problem.detail : undefined;
   throw new ApiError(response.status, detail);
 }
 if(response.status === 204) return undefined as T;
 return response.json() as Promise<T>;
}
