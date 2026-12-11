// Peças da área de treinos: miniatura, etiquetas de músculo, números do exercício e semana do plano.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { imageSource } from './api';
import { useData } from './data';
import { addDays, DAY_ORDER, DAY_SHORT, nextTrainingDay, shortPlan } from './format';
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
