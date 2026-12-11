import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useData } from '../../../src/data';
import { dayMonth, officialSheet, planState, shortPlan } from '../../../src/format';
import { colors, font } from '../../../src/theme';
import { Button, Card, Heading, Notice, Screen, StatCard } from '../../../src/ui';

// Mesma foto de fundo do cartão "O seu próximo passo" do portal.
const HERO = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1000&q=70';

export default function Inicio() {
  const { profile, dashboard, planInfo, sheets, blocked, refreshing, pull } = useData();
  const first = String(profile.nome || 'Aluno').split(' ')[0];
  const st = planState(planInfo);
  const w = officialSheet(sheets);
  const count = dashboard.treinosNoMes ?? dashboard.presencasNoMes ?? 0;
  const k = planInfo?.contrato;

  return (
    <Screen refreshing={refreshing} onRefresh={pull}>
      {st && st.tone !== 'ok' ? (
        <Notice tone={st.tone} text={st.msg}>
          <Button small title={planInfo?.situacao === 'SUSPENSO' ? 'Ver meu plano' : 'Ver como pagar'} onPress={() => router.replace('/plano')} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </Notice>
      ) : null}
      <Heading kicker="SEU ESPAÇO, SUA EVOLUÇÃO" title="Meu painel" sub={'Que bom ter você aqui, ' + first + '!'} pill="Área do aluno" />

      {!k ? (
        <Card title="Bem-vindo(a) à Império Fitness!">
          <Text style={[font.muted, { marginBottom: 12 }]}>Para começar, escolha o plano que combina com a sua rotina.</Text>
          <Button title="Escolher meu plano" onPress={() => router.replace('/plano')} />
        </Card>
      ) : (
        <View style={{ borderRadius: 22, overflow: 'hidden', marginBottom: 14, borderWidth: 1, borderColor: '#6b5a2a' }}>
          <Image source={{ uri: HERO }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          <LinearGradient colors={['#08090bf2', '#08090bb0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ padding: 20, paddingVertical: 24 }}>
            <Text style={[font.kicker, { color: '#eac577' }]}>O SEU PRÓXIMO PASSO</Text>
            <Text style={{ fontFamily: font.title.fontFamily, color: '#fff', fontSize: 30, lineHeight: 32, marginTop: 10 }}>Seu próximo treino começa aqui.</Text>
            <Text style={[font.body, { color: '#e4e4e7', fontSize: 14, marginTop: 8, marginBottom: 16 }]}>{w ? w.nome : 'Seu treino está sendo preparado pela academia.'}</Text>
            <Button title={blocked ? 'Renove para treinar' : w ? 'Começar meu treino' : 'Ver meus treinos'} onPress={() => router.replace(blocked ? '/plano' : '/treinos')} style={{ alignSelf: 'flex-start' }} />
          </LinearGradient>
        </View>
      )}

      <View style={{ gap: 0 }}>
        <StatCard label="Treinos no mês" value={String(count)} icon="barbell-outline" />
        <StatCard label="Meu plano" value={k ? 'Plano ' + shortPlan(k.planoNome) : 'Sem plano'} icon="sparkles-outline" small />
        <StatCard label="Próxima mensalidade" value={dayMonth(planInfo?.mensalidade?.vencimento || dashboard.proximoVencimento?.vencimento) || 'Nenhuma'} icon="card-outline" small />
      </View>
      {st?.tone === 'ok' ? <Text style={[font.small, { textAlign: 'center', marginTop: 4, color: colors.faint }]}>Plano em dia</Text> : null}
    </Screen>
  );
}
