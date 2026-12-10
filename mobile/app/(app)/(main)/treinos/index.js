import { router } from 'expo-router';
import { Text } from 'react-native';
import { useData } from '../../../../src/data';
import { currentDay, exInfo, officialSheet, sheetDays } from '../../../../src/format';
import Locked from '../../../../src/Locked';
import { font } from '../../../../src/theme';
import { Button, Heading, Screen } from '../../../../src/ui';
import { DayRow, planNameOf, TypesList, WeekStrip } from '../../../../src/workout';

export default function Treinos() {
  const { sheets, exercises, weekInfo, planInfo, blocked, refreshing, pull } = useData();
  if (blocked) return <Locked />;
  const w = officialSheet(sheets);

  if (!w)
    return (
      <Screen refreshing={refreshing} onRefresh={pull}>
        <Heading kicker="TREINAMENTO PERSONALIZADO" title="Meus treinos" sub="Escolha o seu treino. Eles foram preparados pela academia." />
        <TypesList />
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
      <Button title="Trocar tipo de treino" variant="outline" icon="repeat" onPress={() => router.push('/treinos/tipos')} style={{ marginTop: 8 }} />
    </Screen>
  );
}
