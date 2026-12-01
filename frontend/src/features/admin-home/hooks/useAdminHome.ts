import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../../lib/api';
import { sameSnapshot, validate } from '../types';
import type { Content, Profile, Version } from '../types';
import type { AdminHomeService, HistoryEntry } from '../services/adminHomeService';
import { emptyVersion as empty, initialContent } from '../services/springHomeContract';
import type { CatalogPlan } from '../services/springHomeContract';

const unauthorized = (error: unknown) => error instanceof ApiError && error.status === 401;

export function useAdminHome(service: AdminHomeService, demo: boolean) {
  const [phase, setPhase] = useState<'load' | 'login' | 'ready' | 'error'>('load');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [content, setContent] = useState<Content>({});
  const [draft, setDraft] = useState<Version>(empty);
  const [published, setPublished] = useState<Version>(empty);
  const [catalog, setCatalog] = useState<CatalogPlan[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const pending = useRef(false);
  const generation = useRef(0);
  const objectUrls = useRef<string[]>([]);
  const dirty = !sameSnapshot(content, draft.conteudo);

  const load = useCallback(async () => {
    const attempt = ++generation.current;
    setPhase('load');
    setError('');
    setFeedback('');
    try {
      const user = await service.profile();
      if (generation.current !== attempt) return;
      const [nextDraft, nextPublished, plans] = await Promise.all([service.draft(), service.published(), service.catalog()]);
      if (generation.current !== attempt) return;
      setProfile(user);
      const baseline = nextDraft.id ? nextDraft : { ...empty, conteudo: nextPublished.id ? nextPublished.conteudo : initialContent };
      setDraft(baseline);
      setPublished(nextPublished);
      setContent(baseline.conteudo);
      setCatalog(plans);
      setHistory([]);
      setPhase('ready');
    } catch (cause) {
      if (generation.current !== attempt) return;
      setPhase(unauthorized(cause) ? 'login' : 'error');
      setError(unauthorized(cause) ? '' : 'Não foi possível carregar a Admin Home. Tente novamente.');
    }
  }, [service]);

  useEffect(() => {
    void load();
    const urls = objectUrls.current;
    return () => {
      generation.current++;
      urls.splice(0).forEach(url => URL.revokeObjectURL(url));
    };
  }, [load]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  async function run(action: () => Promise<void>, failure: string, recoverSession = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await action();
    } catch (cause) {
      if (unauthorized(cause) && recoverSession) {
        setPhase('login');
        setError('Sessão expirada. Entre novamente para continuar.');
      } else if (cause instanceof ApiError && cause.status === 403 && recoverSession) {
        try {
          await service.profile();
          setError('A operação foi recusada. Confira sua permissão e tente novamente.');
        } catch (profileError) {
          if (unauthorized(profileError)) {
            setPhase('login');
            setError('Sessão expirada. Entre novamente para continuar.');
          } else setError(failure);
        }
      } else if (cause instanceof ApiError && cause.status === 409) {
        setError('O rascunho no servidor mudou. Revise suas alterações antes de recarregar a versão atual.');
      } else if (cause instanceof ApiError && cause.status === 413) {
        setError('Os dados excedem o limite aceito pela API.');
      } else if (cause instanceof ApiError && cause.status === 415) {
        setError('O servidor rejeitou o formato do arquivo. Selecione um JPEG, PNG ou WebP válido.');
      } else if (cause instanceof ApiError && cause.status === 429) {
        setError('Limite de tentativas atingido. Aguarde antes de tentar novamente.');
      } else if (cause instanceof ApiError && cause.status === 400 && cause.detail) {
        setError(cause.detail);
      } else {
        setError(failure);
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function update(change: (current: Content) => Content) {
    setFeedback('');
    setError('');
    setContent(change);
  }

  function save() {
    const invalid = validate(content);
    if (invalid) { setError(invalid); return; }
    void run(async () => {
      const saved = await service.save(content, draft.revisao);
      setDraft(saved);
      setContent(saved.conteudo);
      setFeedback(demo ? 'Rascunho demonstrativo salvo nesta sessão.' : 'Rascunho salvo.');
    }, 'Não foi possível salvar o rascunho.', true);
  }

  function publish() {
    const invalid = validate(draft.conteudo);
    if (invalid) { setError(invalid); return; }
    if (!draft.id || dirty) return;
    void run(async () => {
      const live = await service.publish(draft);
      const baseline = { ...empty, conteudo: live.conteudo };
      setPublished(live);
      setDraft(baseline);
      setContent(baseline.conteudo);
      setHistory([]);
      if (!demo) { try { localStorage.setItem('imperio-home-publicada', String(Date.now())); } catch { /* atualização por foco continua disponível */ } }
      setFeedback(demo ? 'Simulação concluída. Nenhum site foi alterado.' : 'Versão publicada. A Home pública foi atualizada.');
    }, 'A publicação não foi confirmada. Confira o estado atual antes de tentar novamente.', true);
  }

  function loadHistory() {
    void run(async () => setHistory(await service.history()), 'Não foi possível carregar o histórico.', true);
  }

  function viewVersion(id: string, show: (snapshot: Content) => void) {
    void run(async () => show((await service.version(id)).conteudo), 'Não foi possível abrir a versão.', true);
  }

  function previewSaved(show: (snapshot: Content) => void) {
    void run(async () => show((await service.preview()).conteudo), 'Não foi possível carregar a prévia salva.', true);
  }

  function restore(id: string) {
    void run(async () => {
      const restored = await service.restore(id, draft.revisao);
      setDraft(restored);
      setContent(restored.conteudo);
      setFeedback('Versão restaurada no rascunho. A publicação atual foi preservada.');
    }, 'Não foi possível restaurar a versão.', true);
  }

  function upload(file: File, apply: (media: { id: string; url: string }) => void) {
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      setError('Escolha uma imagem JPEG ou PNG de até 5 MiB.');
      return;
    }
    void run(async () => {
      const media = await service.upload(file);
      if (demo) objectUrls.current.push(media.url);
      apply(media);
      setFeedback('Imagem inserida. Salve o rascunho para registrar a alteração.');
    }, 'Não foi possível enviar a imagem.', true);
  }

  function login(email: string, password: string) {
    void run(async () => {
      await service.login(email, password);
      const user = await service.profile();
      if (dirty && profile?.id === user.id) {
        setProfile(user);
        setPhase('ready');
      } else {
        await load();
      }
    }, 'Não foi possível entrar. Confira as credenciais e a conexão com a API.');
  }

  function logout() {
    void run(async () => {
      await service.logout();
      setProfile(null);
      setContent({});
      setDraft(empty);
      setPublished(empty);
      setPhase('login');
    }, 'Não foi possível encerrar a sessão.', true);
  }

  return { phase, content, draft, published, catalog, history, busy, error, feedback, dirty, load, update, save,
    publish, upload, login, logout, loadHistory, viewVersion, previewSaved, restore };
}
