import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { post } from '../../../../src/api';
import { useData } from '../../../../src/data';
import { exInfo, officialSheet, sheetDays } from '../../../../src/format';
import Locked from '../../../../src/Locked';
import { colors, font } from '../../../../src/theme';
import { BackBar, Button, Empty, Notice, Screen } from '../../../../src/ui';
import { Chips, ExStats, Thumb } from '../../../../src/workout';

export default function Dia() {
  const { d } = useLocalSearchParams();
  const { sheets, exercises, weekInfo, blocked, action } = useData();
  const navigation = useNavigation();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);

  const w = officialSheet(sheets);
  const items = w ? sheetDays(w).list.filter(e => e.diaTreino === d) : [];
  const canTrain = !weekInfo || weekInfo.liberadoHoje;

  // Sair no meio do treino pergunta antes.
  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', e => {
      if (!running || !done.size || leaving.current) return;
      e.preventDefault();
      Alert.alert('Sair sem concluir o treino?', 'Os exercícios marcados neste treino não ficam salvos.', [
        { text: 'Continuar treinando', style: 'cancel' },
        { text: 'Sair', style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
      ]);
    });
    return unsub;
  }, [navigation, running, done]);

  if (blocked) return <Locked />;
  if (!w) return <Screen><Empty text="Escolha o seu treino primeiro." /></Screen>;

  function toggle(id) {
    const next = new Set(done);
    next.has(id) ? next.delete(id) : next.add(id);
    setDone(next);
  }

  async function finish() {
    const go = async () => {
      setBusy(true);
      const ok = await action(async () => {
        if (weekInfo) await post('/me/treinos/realizados', { fichaId: w.id, diaTreino: d });
      }, 'TREINO ' + d + ' concluído! Bom trabalho.');
      setBusy(false);
      if (ok) {
        leaving.current = true;
        setRunning(false);
        router.back();
      }
    };
    const left = items.length - done.size;
    if (left > 0) Alert.alert('Concluir o treino?', 'Ainda faltam ' + left + ' exercício(s). Concluir mesmo assim?', [{ text: 'Voltar', style: 'cancel' }, { text: 'Concluir', onPress: go }]);
    else go();
  }

  return (
    <>
      <Screen>
        <BackBar title={'Treino ' + d} sub={items.length + ' exercício' + (items.length === 1 ? '' : 's')} />
        {running ? (
          <View style={{ marginBottom: 14 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.field, overflow: 'hidden' }}>
              <View style={{ height: 8, width: Math.round((done.size * 100) / Math.max(1, items.length)) + '%', backgroundColor: colors.gold }} />
            </View>
            <Text style={[font.muted, { marginTop: 6 }]}>{done.size} de {items.length} exercícios feitos</Text>
          </View>
        ) : null}
        {!items.length ? <Empty text="Nenhum exercício neste dia." /> : null}
        {items.map(e => {
          const x = exInfo(e, exercises);
          const ok = done.has(e.id);
          return (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Pressable
                onPress={() => router.push({ pathname: '/treinos/exercicio', params: { d, id: e.id } })}
                accessibilityRole="button"
                style={({ pressed }) => [{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.panel, borderColor: ok ? colors.ok : colors.line, borderWidth: 1, borderRadius: 14, padding: 12 }, pressed && { opacity: 0.85 }]}
              >
                <Thumb media={x.img} play={!!x.video} />
                <View style={{ flex: 1 }}>
                  <Text style={font.h3}>{x.nome}</Text>
                  <Chips items={x.grupo ? [x.grupo] : []} />
                  <ExStats e={e} />
                </View>
              </Pressable>
              {running ? (
                <Pressable
                  onPress={() => toggle(e.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: ok }}
                  accessibilityLabel={'Marcar ' + x.nome + ' como feito'}
                  hitSlop={6}
                  style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: ok ? colors.ok : colors.lineStrong, backgroundColor: ok ? colors.ok : 'transparent', alignItems: 'center', justifyContent: 'center' }}
                >
                  {ok ? <Ionicons name="checkmark" size={22} color={colors.goldDark} /> : null}
                </Pressable>
              ) : null}
            </View>
          );
        })}
        <View style={{ marginTop: 8 }}>
          {running ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Cancelar" variant="outline" onPress={() => { setRunning(false); setDone(new Set()); }} style={{ flex: 1 }} />
              <Button title={'Concluir TREINO ' + d} onPress={finish} busy={busy} style={{ flex: 2 }} />
            </View>
          ) : canTrain ? (
            <Button title={'Iniciar TREINO ' + d} onPress={() => { setRunning(true); setDone(new Set()); }} />
          ) : (
            <>
              <Notice tone="warn" text={(weekInfo?.motivo || 'Treino indisponível hoje.') + ' Você pode ver os exercícios e os vídeos à vontade.'} />
              <Button title="Treino bloqueado hoje" disabled />
            </>
          )}
        </View>
      </Screen>
    </>
  );
}
