const API = import.meta.env.VITE_API_URL || '/api';
export async function api<T>(path:string, options:RequestInit={}):Promise<T>{
 const response=await fetch(`${API}${path}`,{...options,credentials:'include',headers:{...(options.body instanceof FormData?{}:{'Content-Type':'application/json'}),...options.headers}});
 if(!response.ok) throw new Error(`API ${response.status}: ${await response.text()}`);
 return response.json() as Promise<T>;
}
export const sitePublicado=()=>api<{id:string;conteudo:SiteContent}>('/site');
export const meuPerfil=()=>api<{id:string;email:string}>('/auth/me');
export const entrar=(email:string,senha:string)=>api<{ok:boolean}>('/auth/login',{method:'POST',body:JSON.stringify({email,senha})});
export const sair=()=>api<{ok:boolean}>('/auth/logout',{method:'POST'});
export const rascunho=()=>api<{id:string;conteudo:SiteContent}>('/admin/draft');
export const salvarRascunho=(conteudo:SiteContent)=>api<{id:string}>('/admin/draft',{method:'PUT',body:JSON.stringify({conteudo})});
export const publicar=()=>api<{id:string}>('/admin/publish',{method:'POST'});
export type SiteContent={banner?:Record<string,unknown>;apresentacao?:Record<string,unknown>;planos?:Array<Record<string,unknown>>;galeria?:Array<Record<string,unknown>>;contato?:Record<string,unknown>;config_visual?:Record<string,unknown>};
