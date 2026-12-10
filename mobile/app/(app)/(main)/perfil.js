import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import { api, patch, post, put } from '../../../src/api';
import { useAuth } from '../../../src/auth';
import { useData } from '../../../src/data';
import { cleanPhone, fullDate, maskDate, parseBrDate, passwordChangeError, shortPlan, todayIso } from '../../../src/format';
import { choosePhoto } from '../../../src/photo';
import { colors, font, fonts } from '../../../src/theme';
import { Avatar, Badge, Button, Card, Field, Heading, Notice, PasswordField, Screen, Sheet, useToast } from '../../../src/ui';

const PREF_CATS = ['GERAL', 'TREINO', 'PROMOCOES'];

function ChangePassword({ visible, onClose }) {
  const { forget } = useAuth();
  const [f, setF] = useState({ atual: '', nova: '', conf: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (visible) {
      setF({ atual: '', nova: '', conf: '' });
      setErr('');
      setDone(false);
    }
  }, [visible]);

  async function submit() {
    const e = passwordChangeError(f.atual, f.nova, f.conf);
    if (e) return setErr(e);
    setBusy(true);
    setErr('');
    try {
      await post('/auth/password', { senhaAtual: f.atual, senha: f.nova, confirmacaoSenha: f.conf });
      setDone(true);
    } catch (ex) {
      setErr(ex.status === 401 ? 'A senha atual está errada.' : ex.message || 'Não deu para trocar a senha agora. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={done ? forget : onClose} title={done ? 'Senha alterada' : 'Alterar senha'} sub={done ? undefined : 'Depois de trocar, você entra de novo com a senha nova.'}>
      {done ? (
        <>
          <Text style={[font.body, { marginBottom: 16 }]}>Por segurança, você saiu da sua conta em todos os aparelhos. Entre de novo com a senha nova.</Text>
          <Button title="Entrar de novo" onPress={forget} />
        </>
      ) : (
        <>
          <PasswordField label="Senha atual" value={f.atual} onChangeText={v => setF(s => ({ ...s, atual: v }))} textContentType="password" autoComplete="current-password" />
          <PasswordField label="Senha nova" value={f.nova} onChangeText={v => setF(s => ({ ...s, nova: v }))} textContentType="newPassword" autoComplete="new-password" />
          <PasswordField label="Repita a senha nova" value={f.conf} onChangeText={v => setF(s => ({ ...s, conf: v }))} textContentType="newPassword" autoComplete="new-password" />
          <Text style={[font.small, { marginBottom: 10 }]}>De 6 a 64 caracteres. Evite senhas fáceis, como 123456 ou o seu nome.</Text>
          {err ? <Notice tone="bad" text={err} /> : null}
          <Button title="Salvar senha nova" onPress={submit} busy={busy} />
          <Button title="Cancelar" variant="outline" onPress={onClose} style={{ marginTop: 10 }} />
        </>
      )}
    </Sheet>
  );
}

function DeleteAccount({ visible, onClose }) {
  const { forget } = useAuth();
  const { planInfo } = useData();
  const [senha, setSenha] = useState('');
  const [ciente, setCiente] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (visible) {
      setSenha('');
      setCiente(false);
      setErr('');
    }
  }, [visible]);
  const k = planInfo?.contrato, b = planInfo?.mensalidade;
  const pago = k && b && planInfo?.situacao === 'EM_DIA';

  async function submit() {
    if (!senha) return setErr('Digite a sua senha.');
    if (!ciente) return setErr('Marque que você entendeu que não há devolução do valor já pago.');
    setBusy(true);
    setErr('');
    try {
      await post('/auth/delete-account', { senha });
      Alert.alert('Conta excluída', 'Sua conta foi excluída e os seus dados foram apagados. Obrigado por ter treinado com a gente.', [{ text: 'OK', onPress: forget }], { cancelable: false });
    } catch (ex) {
      setErr(ex.message || 'Não deu para excluir agora. Tente de novo.');
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Excluir minha conta" sub="Não dá para desfazer.">
      <Text style={[font.muted, { marginBottom: 12 }]}>
        Apaga os seus dados pessoais, os seus treinos e a sua evolução, e cancela o seu plano. Os pagamentos já feitos ficam guardados sem o seu nome, para a contabilidade da academia.
      </Text>
      {/* Não há devolução do que já foi pago; a exceção é o direito de arrependimento (CDC, art. 49): até 7 dias para quem contratou pela internet. */}
      <Notice tone="warn">
        {pago ? (
          <Text style={{ color: colors.warn, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginBottom: 8 }}>
            Seu plano <Text style={{ fontFamily: fonts.bold }}>{shortPlan(k.planoNome)}</Text> está pago até <Text style={{ fontFamily: fonts.bold }}>{fullDate(b.vencimento)}</Text>. Ao excluir a conta, o plano é cancelado na hora e esses dias se perdem.
          </Text>
        ) : null}
        <Text style={{ color: colors.warn, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }}>
          <Text style={{ fontFamily: fonts.bold }}>Não há devolução do valor já pago</Text>, mesmo com o plano ativo. Se você pagou pelo app ou pelo portal há até 7 dias, pode pedir a devolução na recepção antes de excluir a conta.
        </Text>
      </Notice>
      <PasswordField label="Digite a sua senha para confirmar" value={senha} onChangeText={setSenha} textContentType="password" autoComplete="current-password" />
      <Pressable onPress={() => setCiente(c => !c)} accessibilityRole="checkbox" accessibilityState={{ checked: ciente }} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 14 }}>
        <Ionicons name={ciente ? 'checkbox' : 'square-outline'} size={24} color={colors.gold} />
        <Text style={[font.body, { flex: 1 }]}>
          Entendi que <Text style={{ fontFamily: fonts.bold }}>não há devolução</Text> do valor já pago.
        </Text>
      </Pressable>
      {err ? <Notice tone="bad" text={err} /> : null}
      <Button title="Excluir minha conta" variant="danger" onPress={submit} busy={busy} />
      <Button title="Cancelar" variant="outline" onPress={onClose} style={{ marginTop: 10 }} />
    </Sheet>
  );
}

function Item({ icon, title, sub, onPress, danger }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomColor: colors.line, borderBottomWidth: 1 }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={danger ? colors.bad : colors.gold} />
      <View style={{ flex: 1 }}>
        <Text style={[font.strong, danger && { color: colors.bad }]}>{title}</Text>
        {sub ? <Text style={font.small}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

export default function Perfil() {
  const { profile, planInfo, contact, action, refresh } = useData();
  const [photoBusy, setPhotoBusy] = useState(false);
  const { logout } = useAuth();
  const toast = useToast();
  const [openData, setOpenData] = useState(false);
  const [form, setForm] = useState({ nome: '', celular: '', nascimento: '' });
  const [saving, setSaving] = useState(false);
  const [pwd, setPwd] = useState(false);
  const [del, setDel] = useState(false);
  const [prefOn, setPrefOn] = useState(true);
  const [prefBusy, setPrefBusy] = useState(false);

  useEffect(() => {
    setForm({ nome: profile.nome || '', celular: profile.celular || '', nascimento: fullDate(profile.dataNascimento) });
  }, [profile]);

  useEffect(() => {
    api('/me/preferencias')
      .then(l => setPrefOn(!(Array.isArray(l) ? l : []).some(p => p.canal === 'PORTAL' && PREF_CATS.includes(p.categoria) && p.habilitada === false)))
      .catch(() => {});
  }, []);

  async function saveData() {
    const nasc = form.nascimento ? parseBrDate(form.nascimento) : null;
    if (form.nome.trim().length < 3) return toast('Digite o seu nome completo.');
    if (cleanPhone(form.celular).replace('+', '').length < 10) return toast('Digite o celular com DDD.');
    if (form.nascimento && (!nasc || nasc > todayIso(planInfo))) return toast('Digite a data de nascimento no formato dd/mm/aaaa.');
    setSaving(true);
    await action(
      () => patch('/me', { nome: form.nome.trim(), celular: cleanPhone(form.celular), objetivo: profile.objetivo || '', metaMensal: profile.metaMensal || 0, revisao: profile.revisao, dataNascimento: nasc }),
      'Seus dados foram salvos.',
    );
    setSaving(false);
  }

  async function savePref(on) {
    setPrefOn(on);
    setPrefBusy(true);
    try {
      await put('/me/preferencias', { preferencias: PREF_CATS.map(c => ({ categoria: c, canal: 'PORTAL', habilitada: on })) });
      toast(on ? 'Você vai receber os avisos da academia.' : 'Os avisos gerais, de treino e de promoções não vão mais aparecer para você.');
    } catch (e) {
      setPrefOn(!on);
      toast(e.message || 'Não foi possível salvar agora.');
    } finally {
      setPrefBusy(false);
    }
  }

  function confirmLogout() {
    Alert.alert('Sair da conta?', 'Você vai precisar do e-mail e da senha para entrar de novo neste celular.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: logout },
    ]);
  }


  return (
    <Screen>
      <Heading kicker="SUAS INFORMAÇÕES" title="Meu perfil" sub="Atualize seus dados e sua foto." />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Avatar profile={profile} size={90} />
          <View style={{ flex: 1 }}>
            <Text style={[font.h3, { fontSize: 18 }]}>{profile.nome}</Text>
            <Text style={[font.small, { marginBottom: 10 }]}>{profile.email}</Text>
            <Button
              small
              variant="outline"
              title={profile.fotoEm ? 'Alterar foto' : 'Adicionar foto'}
              icon="camera-outline"
              busy={photoBusy}
              style={{ alignSelf: 'flex-start' }}
              onPress={() =>
                choosePhoto({
                  hasPhoto: !!profile.fotoEm,
                  onStart: () => setPhotoBusy(true),
                  onDone: async msg => { await refresh().catch(() => {}); setPhotoBusy(false); toast(msg); },
                  onError: msg => { setPhotoBusy(false); toast(msg); },
                })
              }
            />
          </View>
        </View>
        <Text style={[font.small, { marginTop: 12 }]}>Foto do seu rosto, de frente. Aparece no app e no portal.</Text>
      </Card>

      <Card>
        <Pressable onPress={() => setOpenData(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: openData }} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>Meus dados</Text>
            <Text style={font.small}>Nome, nascimento, e-mail e telefone</Text>
          </View>
          <Ionicons name={openData ? 'chevron-up' : 'chevron-down'} size={20} color={colors.faint} />
        </Pressable>
        {openData ? (
          <View style={{ marginTop: 14 }}>
            <Field label="Nome completo" value={form.nome} onChangeText={v => setForm(s => ({ ...s, nome: v }))} maxLength={160} autoComplete="name" />
            <Field label="Data de nascimento" value={form.nascimento} onChangeText={v => setForm(s => ({ ...s, nascimento: maskDate(v) }))} keyboardType="number-pad" placeholder="dd/mm/aaaa" maxLength={10} />
            <Field label="E-mail" value={profile.email || ''} editable={false} hint="O e-mail é o seu login e não pode ser trocado." />
            <Field label="Telefone" value={form.celular} onChangeText={v => setForm(s => ({ ...s, celular: v }))} keyboardType="phone-pad" maxLength={20} autoComplete="tel" />
            <Button title="Salvar meus dados" onPress={saveData} busy={saving} />
          </View>
        ) : null}
      </Card>

      <Card title="Segurança e acesso">
        <Text style={[font.muted, { marginBottom: 12 }]}>Gerencie sua senha e consulte o acesso à academia.</Text>
        <Button title="Alterar senha" variant="outline" icon="key-outline" onPress={() => setPwd(true)} />
        <Text style={[font.h3, { marginTop: 20, marginBottom: 8 }]}>Reconhecimento facial</Text>
        <Badge text="Não cadastrado" tone="muted" />
        <Text style={[font.small, { marginTop: 10 }]}>
          A biometria facial é um dado pessoal sensível. O cadastro exigirá integração compatível com a catraca, informações claras sobre o tratamento de dados e medidas de proteção.
        </Text>
        <Button
          small
          variant="outline"
          title="Saiba como funcionará"
          style={{ alignSelf: 'flex-start', marginTop: 12 }}
          onPress={() => Alert.alert('Acesso facial', 'O cadastro facial será disponibilizado apenas após a integração segura com a catraca e a definição das regras de privacidade, retenção e alternativas de acesso. A sua foto de perfil não é usada para isso sem a sua autorização.')}
        />
      </Card>

      <Card title="Preferências de notificações">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={[font.muted, { flex: 1 }]}>Avisos gerais, de treino e promoções. Os avisos de mensalidade continuam chegando, porque fazem parte do seu plano.</Text>
          <Switch value={prefOn} onValueChange={savePref} disabled={prefBusy} trackColor={{ true: colors.gold, false: colors.lineStrong }} thumbColor="#fff" accessibilityLabel="Receber avisos da academia" />
        </View>
      </Card>

      <Card>
        <Item icon="headset-outline" title="Ajuda e suporte" sub="Fale com a academia pelo WhatsApp" onPress={() => router.replace('/ajuda')} />
        <Item icon="shield-checkmark-outline" title="Política de privacidade" onPress={() => router.push('/privacidade-app')} />
        <Item icon="log-out-outline" title="Sair da conta" onPress={confirmLogout} />
        <Item icon="trash-outline" title="Excluir minha conta" sub="Apaga os seus dados e cancela o plano, sem devolução" danger onPress={() => setDel(true)} />
      </Card>

      <Text style={[font.small, { textAlign: 'center', marginTop: 10 }]}>Império Fitness · versão {Application.nativeApplicationVersion || '1.0.0'}</Text>
      <ChangePassword visible={pwd} onClose={() => setPwd(false)} />
      <DeleteAccount visible={del} onClose={() => setDel(false)} />
    </Screen>
  );
}
