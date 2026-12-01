import { ApiError, api } from '../../../lib/api';
import type { Content, Profile, Version } from '../types';
import { emptyVersion, fromSpring, initialContent, toSpring } from './springHomeContract';
import type { CatalogPlan, SpringVersion } from './springHomeContract';

export type HistoryEntry = Omit<SpringVersion, 'conteudo'>;
type Page<T> = { items: T[]; total: number };
type Media = { id: string; url: string };

export interface AdminHomeService {
  profile(): Promise<Profile>;
  login(email: string, password: string): Promise<unknown>;
  logout(): Promise<unknown>;
  draft(): Promise<Version>;
  published(): Promise<Version>;
  save(content: Content, revision: number): Promise<Version>;
  publish(draft: Version): Promise<Version>;
  upload(file: File): Promise<Media>;
  catalog(): Promise<CatalogPlan[]>;
  history(): Promise<HistoryEntry[]>;
  version(id: string): Promise<Version>;
  preview(): Promise<Version>;
  restore(id: string, revision: number): Promise<Version>;
}

async function mutate<T>(path: string, method: string, body?: unknown): Promise<T> {
  // A sessão é rotacionada no login. Cada mutação usa o token da sessão atual.
  const csrf = await api<{ headerName: string; token: string }>('/auth/csrf');
  return api<T>(path, { method, headers: { [csrf.headerName]: csrf.token },
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body) });
}

async function list<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 0; ; page++) {
    const result = await api<Page<T>>(path + '?size=100&page=' + page);
    items.push(...result.items);
    if (!result.items.length || items.length >= result.total) return items;
  }
}

const home = '/admin/home';
const versionPath = (id: string) => home + '/versoes/' + encodeURIComponent(id);
const isStatus = (error: unknown, status: number) => error instanceof ApiError && error.status === status;

export const spring: AdminHomeService = {
  async profile() {
    const actor = await api<Profile & { papel: string }>('/auth/me');
    if (actor.papel !== 'ADMIN') throw new ApiError(401);
    return actor;
  },
  login: (email, senha) => mutate('/auth/admin/login', 'POST', { email, senha }),
  logout: () => mutate<void>('/auth/logout', 'POST'),
  async draft() {
    try { return fromSpring(await api<SpringVersion>(home + '/rascunho')); }
    catch (error) { if (!isStatus(error, 404)) throw error; return emptyVersion; }
  },
  async published() {
    const version = await api<SpringVersion | { publicada: false }>('/public/home', { cache: 'no-store' });
    return 'id' in version ? fromSpring(version, true) : emptyVersion;
  },
  async save(content, revisao) {
    return fromSpring(await mutate<SpringVersion>(home + '/rascunho', 'PUT', { revisao, conteudo: toSpring(content) }));
  },
  async publish({ id, revisao }) {
    return fromSpring(await mutate<SpringVersion>(home + '/publicar', 'POST', { id, revisao }), true);
  },
  async upload(file) {
    const form = new FormData();
    form.append('file', file);
    const alt = file.name.replace(/\.[^.]+$/, '').replace(/[<>]/g, '').trim().slice(0, 200);
    form.append('alt', alt || 'Imagem da academia');
    const { id, previewUrl } = await mutate<{ id: string; previewUrl: string }>('/admin/uploads', 'POST', form);
    return { id, url: previewUrl };
  },
  catalog: () => list('/public/planos'),
  history: () => list(home + '/versoes'),
  async preview() { return fromSpring(await api<SpringVersion>(home + '/previa')); },
  async version(id) { return fromSpring(await api<SpringVersion>(versionPath(id))); },
  async restore(id, revisaoRascunho) {
    return fromSpring(await mutate<SpringVersion>(versionPath(id) + '/restaurar', 'POST', { revisaoRascunho }));
  },
};

export function createDemoService(): AdminHomeService {
  let draft: Version = emptyVersion;
  let published: Version = emptyVersion;
  const history: Version[] = [];
  return {
    async profile() { return { id: 'demo', nome: 'Demonstração' }; },
    async login() {},
    async logout() {},
    async draft() { return structuredClone(draft); },
    async published() { return structuredClone(published); },
    async save(content) {
      draft = { id: draft.id ?? crypto.randomUUID(), revisao: draft.revisao + 1, conteudo: structuredClone(content) };
      return structuredClone(draft);
    },
    async publish() {
      if (!draft.id) throw new Error('Salve o rascunho antes de publicar.');
      published = { ...draft, numeroVersao: history.length + 1, publicadaEm: new Date().toISOString(), status: 'PUBLICADA' };
      history.unshift(published);
      draft = emptyVersion;
      return structuredClone(published);
    },
    async upload(file) { return { id: crypto.randomUUID(), url: URL.createObjectURL(file) }; },
    async catalog() { return []; },
    async history() {
      return history.flatMap(({ id, revisao, numeroVersao, publicadaEm }) => id
        ? [{ id, revisao, numeroVersao: numeroVersao!, publicadaEm: publicadaEm!, status: 'PUBLICADA' }] : []);
    },
    async preview() { return structuredClone(draft); },
    async version(id) { return structuredClone(history.find(item => item.id === id) ?? emptyVersion); },
    async restore(id) { return this.save(history.find(item => item.id === id)?.conteudo ?? initialContent, draft.revisao); },
  };
}
