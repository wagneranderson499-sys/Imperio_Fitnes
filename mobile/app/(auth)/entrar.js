import { Link } from 'expo-router';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { retryable } from '../../src/api';
import { useAuth } from '../../src/auth';
import { colors, font, fonts } from '../../src/theme';
import { Button, Field, Notice, PasswordField, Screen } from '../../src/ui';

export default function Entrar() {
  const { login, expired } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function submit() {
    if (!email.trim() || !senha) {
      setMsg({ tone: 'bad', text: 'Digite o seu e-mail e a sua senha.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    // Se o servidor estiver acordando, tenta sozinho por até 2 minutos.
    for (let attempt = 0; attempt < 24; attempt++) {
      try {
        await login(email, senha);
        return;
      } catch (e) {
        if (!retryable(e)) {
          setMsg({ tone: 'bad', text: e.status === 401 ? 'E-mail ou senha incorretos. Se acabou de se cadastrar, confirme o e-mail antes de entrar.' : e.message });
          break;
        }
        setMsg({ tone: 'warn', text: 'O servidor estava em pausa e está acordando. Isso pode levar até 2 minutos. Fique nesta tela.' });
        await new Promise(r => setTimeout(r, 5000));
      }
    }
    setBusy(false);
  }

  return (
    <Screen style={{ paddingTop: 48 }}>
      <View style={{ alignItems: 'center', marginBottom: 28 }}>
        <Image source={require('../../assets/icon.png')} style={{ width: 120, height: 120, borderRadius: 60 }} accessibilityLabel="Império Fitness" />
        <Text style={[font.title, { marginTop: 18, textAlign: 'center' }]}>
          BEM-VINDO <Text style={{ color: colors.gold }}>DE VOLTA.</Text>
        </Text>
        <Text style={[font.muted, { marginTop: 6, textAlign: 'center' }]}>Entre com o e-mail e a senha da sua conta de aluno.</Text>
      </View>
      {expired ? <Notice tone="warn" text="Sua sessão terminou (a senha foi trocada ou a conta mudou). Entre de novo." /> : null}
      {msg ? <Notice tone={msg.tone} text={msg.text} /> : null}
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        autoComplete="email"
        placeholder="voce@exemplo.com"
        maxLength={254}
      />
      <PasswordField label="Senha" value={senha} onChangeText={setSenha} textContentType="password" autoComplete="current-password" onSubmitEditing={submit} returnKeyType="go" />
      <Button title={busy ? 'Entrando…' : 'Entrar'} onPress={submit} busy={busy} />
      <Link href="/esqueci" style={{ color: colors.gold, textAlign: 'center', marginTop: 18, fontFamily: fonts.bold }}>
        Esqueci minha senha
      </Link>
      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 24 }} />
      <Text style={[font.muted, { textAlign: 'center', marginBottom: 12 }]}>Ainda não tem conta?</Text>
      <Link href="/cadastro" asChild>
        <Button title="Criar minha conta" variant="outline" />
      </Link>
      <Link href="/privacidade" style={{ color: colors.faint, textAlign: 'center', marginTop: 24, fontSize: 13 }}>
        Política de privacidade
      </Link>
    </Screen>
  );
}
