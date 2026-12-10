// Peças da área de treinos: miniatura, etiquetas de músculo, números do exercício, semana do plano
// e a lista de tipos de treino.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { api, imageSource } from './api';
import { useData } from './data';
import { addDays, DAY_ORDER, DAY_SHORT, exInfo, nextTrainingDay, officialSheet, orderedEx, shortPlan } from './format';
import { colors, font, fonts } from './theme';
import { Badge, Button, Card } from './ui';

export function Thumb({ media, label, play, size = 58 }) {
  const src = imageSource(media);
  return (
    <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: '#fff', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {src ? <Image source={src} style={{ width: size, height: size }} resizeMode="contain" accessibilityIgnoresInvertColors /> : <Text style={{ fontFamily: fonts.bold, fontSize: 20, color: colors.goldDark }}>{label || ''}</Text>}
      {play ? (
        <View style={{ position: 'absolute', right: 4, bottom: 4, backgroundColor: colors.gold, borderRadius: 10, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="play" size={11} color={colors.goldDark} />
        </View>
      ) : null}
    </View>
  );
}

export function Chips({ items }) {
  if (!items?.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
      {items.map(g => (
        <View key={g} style={{ backgroundColor: colors.field, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{g}</Text>
        </View>
      ))}
    </View>
  );
}

export function ExStats({ e }) {
  const parts = [[e.series, 'séries'], [e.repeticoes, 'reps']];
  if (Number(e.cargaInicialKg) > 0) parts.push([e.cargaInicialKg + ' kg', '']);
  if (e.descansoSeg != null) parts.push([e.descansoSeg + ' seg', 'descanso']);
  return <Text style={[font.small, { marginTop: 6 }]}>{parts.map(([a, b]) => a + (b ? ' ' + b : '')).join('  ·  ')}</Text>;
}

/** Sua semana: dias liberados pelo plano, treinos feitos e o aviso do dia. */
export function WeekStrip({ planName }) {
  const { weekInfo: info } = useData();
  if (!info) return null;
  const lim = info.limiteSemana;
  const chosen = new Set(info.diasTreino || []);
  const doneDates = new Set((info.realizados || []).map(r => r.data));
  const head = lim == null ? 'Plano ' + (planName || 'livre') + ': treino liberado todos os dias' : 'Plano ' + planName + ': ' + lim + ' treinos por semana · ' + info.feitosNaSemana + ' de ' + lim + ' feitos';
  let note;
  if (info.feitoHoje) note = 'Treino de hoje concluído. Bom trabalho!';
  else if (info.liberadoHoje) note = 'Hoje é dia de treino.';
  else {
    const nx = chosen.size && info.feitosNaSemana < lim ? nextTrainingDay(info) : '';
    note = (info.motivo || '') + (nx ? ' Próximo: ' + nx + '.' : '');
  }
  return (
    <Card style={!info.liberadoHoje ? { opacity: 0.95 } : null}>
      <Text style={font.h3}>Sua semana</Text>
      <Text style={[font.small, { marginTop: 2 }]}>{head}</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 12 }}>
        {DAY_ORDER.map((wd, i) => {
          const date = addDays(info.semanaInicio, i);
          const done = doneDates.has(date);
          const on = lim == null || chosen.has(wd);
          const today = date === info.hoje;
          return (
            <View key={wd} style={{ alignItems: 'center', width: 40, paddingVertical: 6, borderRadius: 10, backgroundColor: today ? colors.field : 'transparent', borderWidth: today ? 1 : 0, borderColor: colors.gold }}>
              <Text style={{ fontSize: 11, color: on ? colors.text : colors.faint }}>{DAY_SHORT[wd]}</Text>
              {done ? <Ionicons name="checkmark-circle" size={20} color={colors.ok} style={{ marginTop: 2 }} /> : <Text style={{ fontFamily: fonts.bold, marginTop: 4, color: on ? colors.gold : colors.faint }}>{date.slice(8)}</Text>}
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
        {!info.liberadoHoje ? <Ionicons name="lock-closed" size={14} color={colors.muted} style={{ marginTop: 2 }} /> : null}
        <Text style={[font.muted, { flex: 1 }]}>{note}</Text>
      </View>
      {lim != null ? <Button small variant="outline" title={chosen.size ? 'Mudar meus dias' : 'Escolher meus dias'} onPress={() => router.push('/treinos/dias')} style={{ marginTop: 12, alignSelf: 'flex-start' }} /> : null}
    </Card>
  );
}

/** Lista dos tipos de treino da academia (o aluno escolhe um; pode trocar quando quiser). */
export function TypesList({ afterChoose }) {
  const { models, sheets, contracts, plans, weekInfo, exercises, action } = useData();
  const [details, setDetails] = useState({});
  const cur = officialSheet(sheets);
  const c = contracts.find(x => ['ATIVO', 'AGUARDANDO', 'SUSPENSO'].includes(x.status));
  const rec = plans.find(p => p.id === c?.planoId)?.modeloPadraoId;

  useEffect(() => {
    let alive = true;
    Promise.all(models.map(m => api('/me/modelos/' + m.id).then(d => [m.id, d]).catch(() => null))).then(rows => {
      if (alive) setDetails(Object.fromEntries(rows.filter(Boolean)));
    });
    return () => {
      alive = false;
    };
  }, [models]);

  function choose(m) {
    const go = () =>
      action(async () => {
        await api('/me/treinos', { method: 'POST', body: { nome: m.nome, modeloId: m.id, exercicios: [] } });
      }, 'Treino escolhido: ' + m.nome + '.').then(ok => ok && afterChoose && afterChoose());
    if (cur) Alert.alert('Trocar o seu treino?', 'O seu treino passa a ser "' + m.nome + '".', [{ text: 'Voltar', style: 'cancel' }, { text: 'Trocar', onPress: go }]);
    else go();
  }

  return (
    <View>
      <Text style={[font.muted, { marginBottom: 6 }]}>Os treinos foram preparados pela academia. Escolha o que combina com a sua rotina; você pode trocar quando quiser.</Text>
      {weekInfo?.limiteSemana ? <Text style={[font.muted, { marginBottom: 12 }]}>Seu plano libera {weekInfo.limiteSemana} dias por semana, por isso aparecem os treinos de até {weekInfo.limiteSemana}x.</Text> : <View style={{ height: 8 }} />}
      {!models.length ? <Text style={font.muted}>Nenhum tipo de treino disponível. Fale com a recepção.</Text> : null}
      {models.map(m => {
        const det = details[m.id];
        const ex = det ? orderedEx(det) : [];
        const days = [...new Set(ex.map(e => e.diaTreino))];
        const isCur = cur && cur.modeloId === m.id;
        return (
          <Card key={m.id} style={isCur ? { borderColor: colors.gold } : null}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Thumb media={ex[0] ? exInfo(ex[0], exercises).img : null} label={days.join('')} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{m.nome}</Text>
                {m.id === rec ? <View style={{ marginTop: 4 }}><Badge text="Recomendado para o seu plano" tone="warn" /></View> : null}
                {m.descricao ? <Text style={[font.muted, { marginTop: 4 }]}>{m.descricao}</Text> : null}
                <Chips items={days.map(d => 'Treino ' + d)} />
              </View>
            </View>
            {isCur ? <Button title="Seu treino atual" variant="outline" disabled style={{ marginTop: 12 }} /> : <Button title="Escolher este treino" onPress={() => choose(m)} style={{ marginTop: 12 }} />}
          </Card>
        );
      })}
    </View>
  );
}

export function DayRow({ label, media, groups, current, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panel, borderColor: current ? colors.gold : colors.line, borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 10 }, pressed && { opacity: 0.85 }]}>
      <Thumb media={media} label={label.replace('TREINO ', '')} />
      <View style={{ flex: 1 }}>
        <Text style={font.h3}>{label}</Text>
        <Chips items={groups} />
      </View>
      {current ? <Badge text="Atual" tone="warn" /> : <Ionicons name="chevron-forward" size={18} color={colors.faint} />}
    </Pressable>
  );
}

export const planNameOf = planInfo => shortPlan(planInfo?.contrato?.planoNome);
