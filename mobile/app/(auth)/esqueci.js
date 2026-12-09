import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { post } from '../../src/api';
import { font } from '../../src/theme';
import { Button, Field, Notice, Screen } from '../../src/ui';

export default function Esqueci() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setMsg({ tone: 'bad', text: 'Digite o e-mail da sua conta.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await post('/auth/forgot-password', { email: email.trim() });
      setMsg({ tone: 'ok', text: 'Se esse e-mail tiver conta na Império Fitness, enviamos um link para criar uma senha nova. Abra o e-mail no celular, crie a senha e depois volte aqui para entrar. Confira também o spam.' });
    } catch (e) {
      setMsg({ tone: 'bad', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Text style={[font.muted, { marginBottom: 18 }]}>Digite o e-mail da sua conta. Vamos mandar um link para você criar uma senha nova.</Text>
      {msg ? <Notice tone={msg.tone} text={msg.text} /> : null}
      <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" maxLength={254} />
      {msg?.tone === 'ok' ? (
        <Button title="Voltar para o login" onPress={() => router.back()} />
      ) : (
        <Button title={busy ? 'Enviando…' : 'Enviar o link'} onPress={submit} busy={busy} />
      )}
    </Screen>
  );
}
