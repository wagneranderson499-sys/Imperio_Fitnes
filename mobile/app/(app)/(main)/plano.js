import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, Text, View } from 'react-native';
import { api, post } from '../../../src/api';
import { useData } from '../../../src/data';
import { addDays, billStatus, capitalize, fmtDay, fullDate, money, monthOf, PAYABLE, periodLabel, planState, shortPlan, todayIso } from '../../../src/format';
import { colors, font } from '../../../src/theme';
import { Badge, Button, Card, Field, Heading, Notice, Row, Screen, Sheet, useToast } from '../../../src/ui';

function PlanCards({ plans, mode, currentId, onPick }) {
  const ordered = plans.slice().sort((a, b) => Number(b.precoAtual) - Number(a.precoAtual));
  const top = Number(ordered[0]?.precoAtual);
  return ordered.map(p => {
    const featured = plans.length > 1 && Number(p.precoAtual) === top;
    const benefits = Array.isArray(p.beneficiosJson) ? p.beneficiosJson : [];
    const isCur = mode === 'swap' && p.id === currentId;
    return (
      <Card key={p.id} style={featured ? { borderColor: colors.gold } : null}>
        {featured ? <Badge text="MAIS COMPLETO" tone="warn" /> : null}
        <Text style={[font.h2, { marginTop: featured ? 8 : 0 }]}>{shortPlan(p.nome)}</Text>
        <Text style={[font.h3, { color: colors.gold, marginTop: 4 }]}>
          {money(p.precoAtual)} <Text style={font.small}>{periodLabel(p.periodicidade)}</Text>
        </Text>
        {benefits.map(b => (
          <View key={b} style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <Ionicons name="checkmark" size={16} color={colors.gold} />
            <Text style={[font.muted, { flex: 1 }]}>{b}</Text>
          </View>
        ))}
        {isCur ? (
          <Button title="Seu plano atual" variant="outline" disabled style={{ marginTop: 12 }} />
        ) : (
          <Button title={mode === 'swap' ? 'Trocar para este plano' : 'Quero este plano'} variant={featured ? 'primary' : 'outline'} onPress={() => onPick(p)} style={{ marginTop: 12 }} />
        )}
      </Card>
    );
  });
}

function whatsLink(contact, text) {
  return contact ? contact + '?text=' + encodeURIComponent(text) : '';
}

/** Pagar a mensalidade: PIX dentro do app ou cartão na página segura do Mercado Pago. */
function PaySheet({ visible, onClose }) {
  const { planInfo, profile, contact, refresh } = useData();
  const toast = useToast();
  const [view, setView] = useState('menu'); // menu | busy | pix | done | error | manual
  const [pix, setPix] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(null);
  const timer = useRef(null);
  const b = planInfo?.mensalidade;
  const k = planInfo?.contrato;

  useEffect(() => {
    if (visible) setView(planInfo?.pagamentoOnline ? 'menu' : 'manual');
    return () => clearInterval(timer.current);
  }, [visible, planInfo?.pagamentoOnline]);

  if (!b || !k) return null;
  const mes = monthOf(b.competencia || b.vencimento);
  const head = 'Mensalidade de ' + mes + ' · ' + money(b.saldo ?? b.valor) + ' · vence ' + fullDate(b.vencimento);
  const msg = 'Olá! Sou ' + (profile.nome || 'aluno(a)') + ' e quero pagar a mensalidade de ' + mes + ' do plano ' + shortPlan(k.planoNome) + ' (' + money(b.saldo ?? b.valor) + ').';

  const close = () => {
    clearInterval(timer.current);
    onClose();
  };

  async function payPix() {
    setView('busy');
    try {
      const r = await post('/me/mensalidades/' + encodeURIComponent(b.id) + '/pix', {});
      setPix(r);
      setView('pix');
      clearInterval(timer.current);
      let n = 0;
      timer.current = setInterval(async () => {
        if (++n > 180) return clearInterval(timer.current);
        try {
          const st = await api('/me/mensalidades/' + encodeURIComponent(b.id) + '/pagamento');
          if (st.cobrancaStatus === 'PAGA') {
            clearInterval(timer.current);
            setView('done');
            refresh().catch(() => {});
          }
        } catch {
          // tenta de novo no próximo ciclo
        }
      }, 5000);
    } catch (e) {
      setError(e.message || 'Não foi possível abrir o pagamento agora.');
      setRetry(() => payPix);
      setView('error');
    }
  }

  async function payCard() {
    setView('busy');
    try {
      const r = await post('/me/mensalidades/' + encodeURIComponent(b.id) + '/cartao', {});
      await WebBrowser.openBrowserAsync(r.url, { dismissButtonStyle: 'close', presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN });
      const st = await api('/me/mensalidades/' + encodeURIComponent(b.id) + '/pagamento').catch(() => null);
      await refresh().catch(() => {});
      if (st?.cobrancaStatus === 'PAGA') setView('done');
      else {
        close();
        toast(['in_process', 'pending', 'authorized'].includes(st?.pagamentoStatus) ? 'Pagamento em análise pelo Mercado Pago. A confirmação aparece aqui quando sair.' : 'O pagamento com cartão não foi concluído. Se você pagou, a confirmação aparece em instantes.');
      }
    } catch (e) {
      setError(e.message || 'Não foi possível abrir o pagamento agora.');
      setRetry(() => payCard);
      setView('error');
    }
  }

  const manual = (
    <View>
      <Text style={[font.muted, { marginBottom: 12 }]}>Você pode pagar na recepção da academia, em dinheiro, cartão ou PIX. Se preferir fazer o PIX de casa, mande o comprovante pelo WhatsApp da academia.</Text>
      {contact ? <Button title="Falar com a academia no WhatsApp" variant="outline" icon="logo-whatsapp" onPress={() => Linking.openURL(whatsLink(contact, msg))} /> : null}
      <Text style={[font.small, { marginTop: 12 }]}>Assim que a academia registrar o pagamento, o seu plano fica em dia aqui no app.</Text>
    </View>
  );

  return (
    <Sheet visible={visible} onClose={close} title="Pagar mensalidade" sub={head}>
      {view === 'menu' ? (
        <View>
          <Pressable onPress={payPix} accessibilityRole="button" style={({ pressed }) => [optStyle, pressed && { opacity: 0.8 }]}>
            <Ionicons name="qr-code-outline" size={26} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>PIX</Text>
              <Text style={font.muted}>QR code ou copia e cola. Confirma na hora.</Text>
            </View>
          </Pressable>
          <Pressable onPress={payCard} accessibilityRole="button" style={({ pressed }) => [optStyle, pressed && { opacity: 0.8 }]}>
            <Ionicons name="card-outline" size={26} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>Cartão</Text>
              <Text style={font.muted}>Crédito ou débito, na página segura do Mercado Pago.</Text>
            </View>
          </Pressable>
          <Button title="Prefere pagar na recepção?" variant="ghost" onPress={() => setView('manual')} />
          <Text style={[font.small, { marginTop: 8, textAlign: 'center' }]}>Pagamento processado pelo Mercado Pago.</Text>
        </View>
      ) : null}
      {view === 'manual' ? manual : null}
      {view === 'busy' ? (
        <View style={{ alignItems: 'center', paddingVertical: 30 }}>
          <ActivityIndicator color={colors.gold} size="large" />
          <Text style={[font.muted, { marginTop: 12 }]}>Abrindo o pagamento…</Text>
        </View>
      ) : null}
      {view === 'pix' && pix ? (
        <View style={{ alignItems: 'center' }}>
          {pix.qrCodeBase64 ? <Image source={{ uri: 'data:image/png;base64,' + pix.qrCodeBase64 }} style={{ width: 220, height: 220, backgroundColor: '#fff', borderRadius: 12 }} accessibilityLabel="QR code do PIX" /> : null}
          <Text style={[font.muted, { textAlign: 'center', marginVertical: 12 }]}>Abra o app do seu banco, escolha pagar com PIX e leia o QR code, ou copie o código.</Text>
          <Button
            title="Copiar código PIX"
            icon="copy-outline"
            onPress={async () => {
              await Clipboard.setStringAsync(pix.qrCode || '');
              toast('Código PIX copiado. Cole no app do seu banco.');
            }}
            style={{ alignSelf: 'stretch' }}
          />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 14 }}>
            <ActivityIndicator color={colors.gold} size="small" />
            <Text style={font.muted}>Aguardando o pagamento. A confirmação aparece aqui sozinha.</Text>
          </View>
          {pix.expiraEm ? <Text style={[font.small, { marginTop: 8 }]}>Este PIX vale até {fmtDay(pix.expiraEm)} às {new Date(pix.expiraEm).toTimeString().slice(0, 5)}.</Text> : null}
        </View>
      ) : null}
      {view === 'done' ? (
        <View style={{ alignItems: 'center', paddingVertical: 18 }}>
          <Ionicons name="checkmark-circle" size={56} color={colors.ok} />
          <Text style={[font.h2, { marginTop: 10 }]}>Pagamento confirmado!</Text>
          <Text style={[font.muted, { marginTop: 4, marginBottom: 16 }]}>Seu plano está em dia.</Text>
          <Button title="Fechar" onPress={close} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : null}
      {view === 'error' ? (
        <View>
          <Notice tone="bad" text={error} />
          <Button title="Tentar de novo" onPress={() => retry && retry()} />
          <Button title="Voltar" variant="outline" onPress={() => setView('menu')} style={{ marginTop: 10 }} />
        </View>
      ) : null}
    </Sheet>
  );
}

const optStyle = { flexDirection: 'row', gap: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 14, padding: 14, marginBottom: 10 };

export default function Plano() {
  const { planInfo, plans, enrollments, action, refreshing, pull } = useData();
  const [view, setView] = useState('main'); // main | swap
  const [paying, setPaying] = useState(false);
  const [confirm, setConfirm] = useState(null); // {type:'new'|'swap', plan} | {type:'cancel'}
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const info = planInfo;
  const k = info?.contrato;
  const today = todayIso(info);

  async function run(fn, ok) {
    setBusy(true);
    const done = await action(fn, ok);
    setBusy(false);
    if (done) {
      setConfirm(null);
      setView('main');
    }
  }

  const confirmSheet = confirm ? (
    <Sheet
      visible
      onClose={() => setConfirm(null)}
      title={confirm.type === 'cancel' ? 'Cancelar plano' : (confirm.type === 'swap' ? 'Trocar para o plano ' : 'Assinar o plano ') + shortPlan(confirm.plan.nome)}
      sub={confirm.type === 'cancel' ? 'O pedido vai para a academia, que confirma o cancelamento.' : money(confirm.plan.precoAtual) + periodLabel(confirm.plan.periodicidade)}
    >
      {confirm.type === 'new' ? (
        <>
          <Text style={[font.body, { marginBottom: 16 }]}>A primeira mensalidade vence hoje e você tem até {fullDate(addDays(today, 5))} para pagar. Se não pagar até lá, o app fica bloqueado até o pagamento. As próximas vencem todo dia {Number(today.slice(8))}.</Text>
          <Button title="Assinar o plano" busy={busy} onPress={() => run(() => post('/me/matriculas', { planoId: confirm.plan.id }), 'Plano ' + shortPlan(confirm.plan.nome) + ' escolhido.')} />
        </>
      ) : null}
      {confirm.type === 'swap' ? (
        <>
          <Text style={[font.body, { marginBottom: 16 }]}>
            A troca vale agora: o seu plano passa a ser o {shortPlan(confirm.plan.nome)} e a mensalidade de {monthOf(info?.mensalidade?.competencia || info?.mensalidade?.vencimento)} fica em {money(confirm.plan.precoAtual)}, com o mesmo vencimento ({fullDate(info?.mensalidade?.vencimento)}). Se houver diferença de valor neste mês, ela é acertada na recepção.
          </Text>
          <Button title="Trocar de plano" busy={busy} onPress={() => run(() => post('/me/plano/troca', { planoId: confirm.plan.id }), 'Pronto! Seu plano agora é o ' + shortPlan(confirm.plan.nome) + '.')} />
        </>
      ) : null}
      {confirm.type === 'cancel' ? (
        <>
          <Notice tone="warn" text="Não há devolução do valor já pago. Se você pagou pelo app ou pelo portal há até 7 dias, peça a devolução na recepção." />
          <Field label="Quer contar o motivo? (opcional)" value={why} onChangeText={setWhy} maxLength={400} multiline placeholder="Ex.: vou mudar de cidade" style={{ minHeight: 80, textAlignVertical: 'top' }} />
          <Button title="Pedir o cancelamento" variant="danger" busy={busy} onPress={() => run(() => post('/me/solicitacoes', { contratoId: k.id, tipo: 'CANCELAMENTO', planoDestinoId: null, motivo: why.trim() || 'Cancelamento pedido pelo app' }), 'Pedido de cancelamento enviado.')} />
        </>
      ) : null}
      <Button title="Voltar" variant="outline" onPress={() => setConfirm(null)} style={{ marginTop: 10 }} />
    </Sheet>
  ) : null;

  if (!k) {
    const pending = enrollments.find(m => m.status === 'PENDENTE');
    return (
      <Screen refreshing={refreshing} onRefresh={pull}>
        <Heading kicker="MINHA ASSINATURA" title="Meu plano" sub="Gerencie sua matrícula e pagamentos." />
        {pending ? (
          <Notice tone="warn" text={'Matrícula solicitada: ' + (shortPlan(plans.find(x => x.id === pending.planoId)?.nome) || 'plano escolhido') + '. A academia vai confirmar a sua matrícula.'} />
        ) : !plans.length ? (
          <Card title="Planos"><Text style={font.muted}>Nenhum plano disponível no momento. Fale com a recepção.</Text></Card>
        ) : (
          <>
            <Text style={[font.muted, { marginBottom: 14 }]}>Para começar, escolha o plano que combina com a sua rotina.</Text>
            <PlanCards plans={plans} mode="new" onPick={p => setConfirm({ type: 'new', plan: p })} />
          </>
        )}
        {confirmSheet}
      </Screen>
    );
  }

  if (view === 'swap' && info.trocaLiberada) {
    const mb = info.mensalidade;
    return (
      <Screen>
        <Button title="Voltar" variant="outline" small icon="chevron-back" onPress={() => setView('main')} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
        <Text style={[font.h1, { marginBottom: 6 }]}>Trocar de plano</Text>
        <Text style={[font.muted, { marginBottom: 14 }]}>
          Escolha o novo plano. A troca vale na hora: o mês que você já pagou continua até a data dele, e a mensalidade de {monthOf(mb?.competencia || mb?.vencimento)} passa a ser no valor do plano novo. Se houver diferença de valor neste mês, ela é acertada na recepção.
        </Text>
        <PlanCards plans={plans} mode="swap" currentId={k.planoId} onPick={p => setConfirm({ type: 'swap', plan: p })} />
        {confirmSheet}
      </Screen>
    );
  }

  const st = planState(info) || { label: k.status, tone: 'warn', msg: '' };
  const b = info.mensalidade;
  const req = info.solicitacao;
  const payable = b && PAYABLE.includes(info.situacao);

  return (
    <Screen refreshing={refreshing} onRefresh={pull}>
      <Heading kicker="MINHA ASSINATURA" title="Meu plano" sub="Gerencie sua matrícula e pagamentos." />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={font.small}>Meu plano</Text>
            <Text style={[font.title, { marginTop: 2 }]}>{shortPlan(k.planoNome)}</Text>
            <Text style={font.muted}>{money(k.precoContratado)}{periodLabel(k.periodicidade).replace('/', ' por ')}</Text>
          </View>
          <Badge text={st.label} tone={st.tone} />
        </View>
        <View style={{ height: 12 }} />
        {st.msg ? <Notice tone={st.tone} text={st.msg} /> : null}
        {req ? <Notice tone="warn" text={(req.tipo === 'TROCA' ? 'Pedido de troca para o plano ' + shortPlan(req.planoDestinoNome) : 'Pedido de cancelamento') + ' enviado em ' + fmtDay(req.criadaEm) + '. A academia vai analisar.'} /> : null}
        {b ? (
          <View style={{ marginBottom: 12 }}>
            <Row label={'Mensalidade de ' + monthOf(b.competencia || b.vencimento)} value={money(b.saldo ?? b.valor)} />
            <Row label="Vencimento" value={fullDate(b.vencimento)} />
            {payable && info.prazo && info.situacao !== 'BLOQUEADO' && info.situacao !== 'VENCE_HOJE' ? <Row label="App aberto até" value={fullDate(info.prazo)} /> : null}
          </View>
        ) : null}
        {b ? <Button title={payable ? 'Pagar mensalidade' : 'Pagar adiantado'} variant={payable ? 'primary' : 'outline'} onPress={() => setPaying(true)} /> : null}
        {req ? (
          <Button title="Pedido em análise" variant="outline" disabled style={{ marginTop: 10 }} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Button title="Trocar de plano" variant="outline" disabled={!info.trocaLiberada} onPress={() => setView('swap')} style={{ flex: 1 }} />
            <Button title="Cancelar plano" variant="outline" disabled={info.cancelamentoLiberado === false} onPress={() => { setWhy(''); setConfirm({ type: 'cancel' }); }} style={{ flex: 1 }} />
          </View>
        )}
        {windowNote(info, req) ? <Text style={[font.small, { marginTop: 10 }]}>{windowNote(info, req)}</Text> : null}
      </Card>

      {(info.mensalidades || []).length ? (
        <Card title="Mensalidades">
          {info.mensalidades.map(m => {
            const s = billStatus(m, today);
            const mes = monthOf(m.competencia || m.vencimento);
            return (
              <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomColor: colors.line, borderBottomWidth: 1, gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={font.body}>{capitalize(mes)} de {String(m.competencia || m.vencimento).slice(0, 4)}</Text>
                  <Text style={font.small}>Plano {shortPlan(m.planoNome)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[font.body, { }]}>{money(m.valor)}</Text>
                  <Text style={{ fontSize: 12, color: { ok: colors.ok, bad: colors.bad, warn: colors.warn, muted: colors.muted }[s.tone] }}>{s.text}</Text>
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
      <PaySheet visible={paying} onClose={() => setPaying(false)} />
      {confirmSheet}
    </Screen>
  );
}

// Troca e cancelamento pelo app: só nos 7 dias depois de pagar ou quando o mês de treino acaba.
function windowNote(info, req) {
  if (req) return '';
  const troca = !info.trocaLiberada, canc = info.cancelamentoLiberado === false;
  if (!troca && !canc) return '';
  const quando = info.cancelamentoLiberadoEm || info.trocaLiberadaEm;
  if (!quando && !canc) return '';
  const oque = troca && canc ? 'A troca e o cancelamento do plano ficam liberados' : troca ? 'A troca de plano fica liberada' : 'O cancelamento do plano fica liberado';
  return oque + ' só nos 7 dias depois de pagar ou quando o seu mês de treino acabar' + (quando ? ', em ' + fullDate(quando) : '') + '. Se precisar antes disso, fale com a recepção.';
}
