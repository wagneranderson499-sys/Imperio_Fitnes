// Sessão do aluno no app. Entra uma vez e fica logado: o token só sai do celular quando a pessoa
// toca em Sair, troca a senha, exclui a conta, ou quando o servidor diz que ele não vale mais.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as Device from 'expo-device';
import { loadToken, post, saveToken, setUnauthorizedHandler } from './api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading'); // loading | in | out
  const [expired, setExpired] = useState(false);

  const forget = useCallback(async () => {
    await saveToken(null);
    setStatus('out');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setExpired(true);
      forget();
    });
    loadToken().then(t => setStatus(t ? 'in' : 'out'));
  }, [forget]);

  const login = useCallback(async (email, senha) => {
    const device = [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 80) || null;
    const session = await post('/auth/app/login', { email: email.trim(), senha, dispositivo: device });
    await saveToken(session.token);
    setExpired(false);
    setStatus('in');
    return session;
  }, []);

  const logout = useCallback(async () => {
    try {
      await post('/auth/app/logout');
    } catch {
      // Sem internet o token some do celular mesmo assim.
    }
    await forget();
  }, [forget]);

  const value = useMemo(() => ({ status, expired, login, logout, forget }), [status, expired, login, logout, forget]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
