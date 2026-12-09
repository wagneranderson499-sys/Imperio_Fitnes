import { Ionicons } from '@expo/vector-icons';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api, post, retryable } from '../../src/api';
import { cleanPhone, maskDate, parseBrDate, todayIso } from '../../src/format';
import { colors, font } from '../../src/theme';
import { REGRAS } from '../../src/texts';
import { Button, Card, Field, Notice, PasswordField, Screen } from '../../src/ui';


export default function Cadastro() {
  const [config, setConfig] = useState(null);
  const [f, setF] = useState({ nome: '', email: '', celular: '', nascimento: '', senha: '', confirmacao: '' });
  const [aceite, setAceite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = k => v => setF(s => ({ ...s, [k]: v }));

  useEffect(() => {
    let alive = true;
    (async () => {
      for (let i = 0; i < 24 && alive; i++) {
        try {
          const c = await api('/public/config');
          if (alive) setConfig(c);
          return;
        } catch (e) {
          if (!retryable(e)) return;
          await new Promise(r => setTimeout(r, 5000));
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function submit() {
    const nascimento = parseBrDate(f.nascimento);
    const erro =
      f.nome.trim().length < 3 ? 'Digite o seu nome completo.' :
      !/^\S+@\S+\.\S+$/.test(f.email.trim()) ? 'Digite um e-mail válido.' :
      cleanPhone(f.celular).replace('+', '').length < 10 ? 'Digite o celular com DDD.' :
      !nascimento || nascimento > todayIso() ? 'Digite a data de nascimento no formato dd/mm/aaaa.' :
      f.senha.length < 6 ? 'A senha precisa ter pelo menos 6 caracteres.' :
      f.senha !== f.confirmacao ? 'As duas senhas não são iguais.' :
      !aceite ? 'Para criar a conta, aceite as regras de matrícula.' :
      !config ? 'Conectando ao servidor… aguarde alguns segundos e tente de novo.' : null;
    if (erro) {
      setMsg({ tone: 'bad', text: erro });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await post('/auth/register', {
        nome: f.nome.trim(),
        email: f.email.trim(),
        celular: cleanPhone(f.celular),
        dataNascimento: nascimento,
        planoId: null,
        senha: f.senha,
        confirmacaoSenha: f.confirmacao,
        aceite: true,
        versaoTermos: config.versaoTermos,
      });
      setMsg({
        tone: 'ok',
        text: config.ativacaoObrigatoria
          ? 'Quase lá! Enviamos um e-mail para ' + f.email.trim() + '. Toque em "Confirmar meu cadastro" no e-mail e depois entre no app. Não chegou? Confira o spam.'
          : 'Conta criada! Agora entre com o seu e-mail e senha.',
      });
      setF({ nome: '', email: '', celular: '', nascimento: '', senha: '', confirmacao: '' });
      setAceite(false);
    } catch (e) {
      setMsg({ tone: 'bad', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  if (msg?.tone === 'ok')
    return (
      <Screen>
        <Notice tone="ok" text={msg.text} />
        <Button title="Ir para o login" onPress={() => router.replace('/entrar')} />
      </Screen>
    );

  return (
    <Screen>
      <Text style={[font.muted, { marginBottom: 18 }]}>Crie a sua conta de aluno. O plano você escolhe depois, dentro do app.</Text>
      {msg ? <Notice tone={msg.tone} text={msg.text} /> : null}
      <Field label="Nome completo" value={f.nome} onChangeText={set('nome')} autoComplete="name" textContentType="name" maxLength={160} />
      <Field label="E-mail" value={f.email} onChangeText={set('email')} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" maxLength={254} hint="O e-mail é o seu login e não pode ser trocado depois." />
      <Field label="Celular com DDD" value={f.celular} onChangeText={set('celular')} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={20} placeholder="(91) 99999-9999" />
      <Field label="Data de nascimento" value={f.nascimento} onChangeText={v => set('nascimento')(maskDate(v))} keyboardType="number-pad" placeholder="dd/mm/aaaa" maxLength={10} />
      <PasswordField label="Senha" value={f.senha} onChangeText={set('senha')} textContentType="newPassword" autoComplete="new-password" />
      <PasswordField label="Repita a senha" value={f.confirmacao} onChangeText={set('confirmacao')} textContentType="newPassword" autoComplete="new-password" />
      <Card title="Regras de matrícula">
        {REGRAS.map(r => (
          <Text key={r} style={[font.muted, { marginBottom: 6 }]}>• {r}</Text>
        ))}
      </Card>
      <Pressable
        onPress={() => setAceite(a => !a)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: aceite }}
        style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 18 }}
      >
        <Ionicons name={aceite ? 'checkbox' : 'square-outline'} size={24} color={colors.gold} />
        <Text style={[font.body, { flex: 1 }]}>
          Li e aceito as regras de matrícula{config?.versaoTermos ? ' (versão ' + config.versaoTermos + ')' : ''} e a{' '}
          <Link href="/privacidade" style={{ color: colors.gold, textDecorationLine: 'underline' }}>política de privacidade</Link>.
        </Text>
      </Pressable>
      <Button title={busy ? 'Criando sua conta…' : 'Criar minha conta'} onPress={submit} busy={busy} />
      <View style={{ height: 12 }} />
    </Screen>
  );
}
