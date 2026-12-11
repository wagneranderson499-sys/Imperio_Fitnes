import { router } from 'expo-router';
import { Text } from 'react-native';
import { useData } from '../../../../src/data';
import { currentDay, exInfo, officialSheet, sheetDays } from '../../../../src/format';
import Locked from '../../../../src/Locked';
import { font } from '../../../../src/theme';
import { Button, Card, Heading, Screen } from '../../../../src/ui';
import { DayRow, planNameOf, WeekStrip } from '../../../../src/workout';

export default function Treinos() {
  const { sheets, exercises, weekInfo, planInfo, blocked, refreshing, pull } = useData();
  if (blocked) return <Locked />;
  const w = officialSheet(sheets);

  if (!w)
    return (
      <Screen refreshing={refreshing} onRefresh={pull}>
        <Heading kicker="TREINAMENTO PERSONALIZADO" title="Meus treinos" />
        <Card title="Seu treino está sendo preparado">
          <Text style={[font.muted, { marginBottom: 14 }]}>O treino é montado pelo instrutor da academia, de acordo com o seu plano e o seu objetivo. Assim que ele for atribuído, aparece aqui.</Text>
          <Button title="Falar com a academia" variant="outline" icon="logo-whatsapp" onPress={() => router.replace('/ajuda')} />
        </Card>
      </Screen>
    );

  const { list, days } = sheetDays(w);
  const atual = currentDay(w, days, weekInfo, null);
  return (
    <Screen refreshing={refreshing} onRefresh={pull}>
      <Heading kicker="TREINAMENTO PERSONALIZADO" title="Meus treinos" sub="Sua ficha preparada pelo instrutor da academia." />
      <Text style={[font.h2, { marginBottom: 2 }]}>Treino {days.length}x na semana</Text>
      <Text style={[font.muted, { marginBottom: 14 }]}>{w.nome}</Text>
      <WeekStrip planName={planNameOf(planInfo)} />
      <Text style={[font.h3, { marginVertical: 8 }]}>Selecione seu treino</Text>
      {days.map(d => {
        const items = list.filter(e => e.diaTreino === d);
        const groups = [...new Set(items.map(e => exInfo(e, exercises).grupo).filter(Boolean))];
        return (
          <DayRow
            key={d}
            label={'TREINO ' + d}
            media={exInfo(items[0] || {}, exercises).img}
            groups={groups}
            current={d === atual}
            onPress={() => router.push({ pathname: '/treinos/dia', params: { d } })}
          />
        );
      })}
      <Text style={[font.small, { marginTop: 8 }]}>Seu treino é montado pela academia. Para mudar, fale com o instrutor ou a recepção.</Text>
    </Screen>
  );
}
