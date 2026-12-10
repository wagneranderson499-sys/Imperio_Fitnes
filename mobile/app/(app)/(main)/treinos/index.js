import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Text } from 'react-native';
import { imageSource } from '../../../../src/api';
import { useData } from '../../../../src/data';
import { currentDay, exInfo, norm, officialSheet, sheetDays } from '../../../../src/format';
import Locked from '../../../../src/Locked';
import { font } from '../../../../src/theme';
import { Button, Card, Field, Heading, Row, Screen } from '../../../../src/ui';
import { DayRow, planNameOf, TypesList, WeekStrip } from '../../../../src/workout';

export default function Treinos() {
  const { sheets, exercises, weekInfo, planInfo, blocked, refreshing, pull } = useData();
  const [q, setQ] = useState('');
  if (blocked) return <Locked />;
  const lib = exercises.filter(e => norm(e.nome).includes(norm(q.trim()))).slice(0, 40);
  // Biblioteca de exercícios, como no portal: instruções e foto de cada exercício.
  const library = (
    <>
      <Text style={[font.kicker, { marginTop: 22 }]}>APRENDA COM SEGURANÇA</Text>
      <Text style={[font.h2, { marginTop: 4 }]}>Biblioteca de exercícios</Text>
      <Text style={[font.muted, { marginBottom: 12 }]}>Consulte instruções e demonstrações.</Text>
      <Field value={q} onChangeText={setQ} placeholder="Buscar exercício (ex.: agachamento)" autoCorrect={false} />
      {!lib.length ? <Text style={font.muted}>Nenhum exercício disponível.</Text> : null}
      {lib.map(e => {
        const src = imageSource(exInfo({ exercicioId: e.id }, exercises).img);
        return (
          <Card key={e.id} title={e.nome}>
            <Row label="Grupo" value={e.grupoMuscular || '-'} />
            {e.instrucoes ? <Text style={[font.muted, { marginTop: 10 }]}>{e.instrucoes}</Text> : null}
            {src ? <Image source={src} style={{ width: 200, height: 200, borderRadius: 12, backgroundColor: '#fff', marginTop: 12 }} resizeMode="contain" accessibilityLabel={e.nome} /> : null}
          </Card>
        );
      })}
    </>
  );
  const w = officialSheet(sheets);

  if (!w)
    return (
      <Screen refreshing={refreshing} onRefresh={pull}>
        <Heading kicker="TREINAMENTO PERSONALIZADO" title="Meus treinos" sub="Escolha o seu treino. Eles foram preparados pela academia." />
        <TypesList />
        {library}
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
      {library}
    </Screen>
  );
}
