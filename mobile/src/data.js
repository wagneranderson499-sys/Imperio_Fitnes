// Tudo o que o aluno vê no app, carregado de uma vez (como o portal do site faz) e recarregado
// depois de cada ação e quando o app volta para a frente.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, list, retryable } from './api';
import { useToast } from './ui';

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

const EMPTY = {
  profile: {}, dashboard: {}, planInfo: null, weekInfo: null, sheets: [], exercises: [], models: [],
  contracts: [], plans: [], notices: [], requests: [], enrollments: [], loads: [], contact: '',
};

async function fetchAll() {
  const [profile, dashboard, planInfo, weekInfo, sheets, exercises, models, contracts, plans, notices, requests, enrollments, loads] = await Promise.all([
    api('/me'),
    api('/me/dashboard'),
    api('/me/plano').catch(() => null),
    api('/me/treinos/semana').catch(() => null),
    ...['/me/treinos', '/me/exercicios', '/me/modelos', '/me/contratos', '/public/planos', '/me/notificacoes', '/me/solicitacoes', '/me/matriculas', '/me/cargas'].map(list),
  ]);
  const fullSheets = await Promise.all(sheets.map(w => api('/me/treinos/' + w.id)));
  return { profile, dashboard, planInfo, weekInfo, sheets: fullSheets, exercises, models, contracts, plans, notices, requests, enrollments, loads };
}

export function DataProvider({ children }) {
  const toast = useToast();
  const [data, setData] = useState(EMPTY);
  const [state, setState] = useState({ ready: false, waking: false, error: null, refreshing: false });
  const busy = useRef(false);
  const contactLoaded = useRef(false);

  const refresh = useCallback(async () => {
    const next = await fetchAll();
    setData(d => ({ ...d, ...next }));
    if (!contactLoaded.current) {
      contactLoaded.current = true;
      api('/public/home')
        .then(h => {
          const v = h?.conteudo?.contato?.waLink;
          if (/^https:\/\/wa\.me\/[0-9]+$/.test(v || '')) setData(d => ({ ...d, contact: v }));
        })
        .catch(() => {
          contactLoaded.current = false;
        });
    }
  }, []);

  // Primeira carga. Se o servidor estiver acordando, tenta de novo a cada 5 segundos por até 2 minutos.
  const boot = useCallback(async () => {
    setState({ ready: false, waking: false, error: null, refreshing: false });
    for (let attempt = 0; attempt < 24; attempt++) {
      try {
        await refresh();
        setState({ ready: true, waking: false, error: null, refreshing: false });
        return;
      } catch (e) {
        if (e?.status === 401) return; // o AuthProvider manda para a tela de entrar
        if (!retryable(e)) {
          setState({ ready: false, waking: false, error: e.message || 'Algo deu errado.', refreshing: false });
          return;
        }
        setState(s => ({ ...s, waking: true }));
        await new Promise(r => setTimeout(r, 5000));
      }
    }
    setState({ ready: false, waking: false, error: 'Não foi possível conectar agora. Verifique a internet e tente de novo.', refreshing: false });
  }, [refresh]);

  useEffect(() => {
    boot();
  }, [boot]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') refresh().catch(() => {});
    });
    return () => sub.remove();
  }, [refresh]);

  const pull = useCallback(async () => {
    setState(s => ({ ...s, refreshing: true }));
    try {
      await refresh();
    } catch (e) {
      toast(e.message);
    } finally {
      setState(s => ({ ...s, refreshing: false }));
    }
  }, [refresh, toast]);

  /** Faz uma alteração no servidor, recarrega tudo e avisa. Devolve true se deu certo. */
  const action = useCallback(async (fn, okMsg) => {
    if (busy.current) return false;
    busy.current = true;
    try {
      await fn();
      await refresh();
      if (okMsg) toast(okMsg);
      return true;
    } catch (e) {
      toast(e.message || 'Não foi possível salvar agora.');
      return false;
    } finally {
      busy.current = false;
    }
  }, [refresh, toast]);

  const value = { ...data, ...state, refresh, pull, action, boot, blocked: !!data.planInfo?.bloqueado };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
