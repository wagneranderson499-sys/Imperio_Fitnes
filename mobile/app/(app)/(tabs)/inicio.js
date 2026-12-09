import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useData } from '../../../src/data';
import { dayMonth, officialSheet, planState, sheetDays, shortPlan } from '../../../src/format';
import { colors, font } from '../../../src/theme';
import { Button, Card, Notice, Screen } from '../../../src/ui';

function Stat({ label, value }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 14 }}>
      <Text style={font.small}>{label}</Text>
      <Text style={[font.h3, { marginTop: 4 }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export default function Inicio() {
  const { profile, dashboard, planInfo, sheets, weekInfo, blocked, refreshing, pull } = useData();
  const first = String(profile.nome || 'Aluno').split(' ')[0];
  const st = planState(planInfo);
  const w = officialSheet(sheets);
  const days = w ? sheetDays(w).days : [];
  const count = dashboard.treinosNoMes ?? dashboard.presencasNoMes ?? 0;
  const k = planInfo?.contrato;

  return (
    <Screen refreshing={refreshing} onRefresh={pull}>
      <Text style={font.kicker}>SEU ESPAÇO, SUA EVOLUÇÃO</Text>
      <Text style={[font.title, { marginTop: 4, marginBottom: 16 }]}>Olá, {first}!</Text>

      {st && st.tone !== 'ok' ? (
        <Notice tone={st.tone} text={st.msg}>
          <Button small title={planInfo?.situacao === 'SUSPENSO' ? 'Ver meu plano' : 'Ver como pagar'} onPress={() => router.navigate('/plano')} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </Notice>
      ) : null}

      {!k ? (
        <Card title="Bem-vindo(a) à Império Fitness!">
          <Text style={[font.muted, { marginBottom: 12 }]}>Para começar, escolha o plano que combina com a sua rotina.</Text>
          <Button title="Escolher meu plano" onPress={() => router.navigate('/plano')} />
        </Card>
      ) : (
        <Card style={{ borderColor: colors.gold + '66' }}>
          <Text style={font.kicker}>O SEU PRÓXIMO PASSO</Text>
          <Text style={[font.h2, { marginTop: 6 }]}>{w ? w.nome : 'Escolha o seu treino'}</Text>
          <Text style={[font.muted, { marginTop: 4, marginBottom: 14 }]}>
            {w ? days.length + ' treino' + (days.length === 1 ? '' : 's') + ' na semana' + (weekInfo?.feitoHoje ? ' · treino de hoje concluído' : '') : 'Os treinos são preparados pela academia. Escolha o que combina com você.'}
          </Text>
          <Button title={blocked ? 'Renove para treinar' : w ? 'Começar meu treino' : 'Escolher treino'} onPress={() => router.navigate(blocked ? '/plano' : '/treinos')} />
        </Card>
      )}

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
        <Stat label="Treinos no mês" value={String(count)} />
        <Stat label="Meu plano" value={k ? shortPlan(k.planoNome) : 'Sem plano'} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Vencimento" value={dayMonth(planInfo?.mensalidade?.vencimento || dashboard.proximoVencimento?.vencimento) || 'Nenhum'} />
        <Stat label="Situação" value={st?.label || (k ? k.status : 'Sem plano')} />
      </View>
    </Screen>
  );
}
