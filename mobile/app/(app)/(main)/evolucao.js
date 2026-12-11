import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { post } from '../../../src/api';
import { useData } from '../../../src/data';
import { fmtDay, fmtKg, loadHistory, loadOptions, matchScore, norm } from '../../../src/format';
import Locked from '../../../src/Locked';
import { colors, font } from '../../../src/theme';
import { Button, Card, Empty, Field, Heading, Row, Screen, useToast } from '../../../src/ui';

export default function Evolucao() {
  const { sheets, loads, blocked, action, refreshing, pull } = useData();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [pick, setPick] = useState(null);
  const [kg, setKg] = useState('');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const opts = useMemo(() => loadOptions(sheets), [sheets]);
  const hist = useMemo(() => loadHistory(sheets, loads), [sheets, loads]);
  if (blocked) return <Locked />;

  const query = norm(q.trim());
  const suggestions = pick && norm(pick.nome) === query ? [] : opts.map(o => [o, matchScore(o, query)]).filter(([, s]) => s >= 0).sort((a, b) => a[1] - b[1] || a[0].nome.localeCompare(b[0].nome, 'pt-BR')).map(([o]) => o).slice(0, 8);
  const groups = [...hist.values()].sort((a, b) => String(b.list[0].registradoEm).localeCompare(String(a.list[0].registradoEm)));

  async function save() {
    const o = pick || opts.find(x => norm(x.nome) === query) || null;
    if (!o) {
      toast('Escolha o exercício na lista.');
      return;
    }
    const v = Number(String(kg).replace(',', '.').trim());
    if (!(v > 0 && v < 100000)) {
      toast('Informe a carga em kg.');
      return;
    }
    setBusy(true);
    const ok = await action(() => post('/me/cargas', { fichaExercicioId: o.id, cargaKg: Math.round(v * 100) / 100, observacao: '' }), 'Carga de ' + fmtKg(v) + ' registrada.');
    setBusy(false);
    if (ok) {
      setKg('');
      setQ('');
      setPick(null);
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={pull}>
      <Heading kicker="ACOMPANHE SUAS CONQUISTAS" title="Minha evolução" sub="O registro das cargas que você usa em cada exercício." />
      <Card title="Registro de cargas">
        <Text style={[font.muted, { marginBottom: 12 }]}>Anote a carga que você usou em cada exercício e acompanhe a sua evolução.</Text>
        {!opts.length ? (
          <Text style={font.muted}>Quando a academia atribuir o seu treino, você poderá registrar as cargas aqui.</Text>
        ) : (
          <>
            <Field label="Exercício" value={q} onChangeText={t => { setQ(t); if (pick && norm(pick.nome) !== norm(t.trim())) setPick(null); }} placeholder="Digite o nome ou o músculo" autoCorrect={false} />
            {q.length > 0 && suggestions.length ? (
              <View style={{ marginTop: -8, marginBottom: 12, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 12, overflow: 'hidden' }}>
                {suggestions.map(o => {
                  const last = hist.get(o.exId)?.list[0];
                  const info = [o.grupo, o.dia ? 'Treino ' + o.dia : '', last ? 'Última: ' + fmtKg(last.cargaKg) : ''].filter(Boolean).join(' · ');
                  return (
                    <Pressable key={o.exId} onPress={() => { setPick(o); setQ(o.nome); }} style={({ pressed }) => [{ padding: 12, backgroundColor: pressed ? colors.field : colors.panel, borderBottomColor: colors.line, borderBottomWidth: 1 }]}>
                      <Text style={font.body}>{o.nome}</Text>
                      {info ? <Text style={font.small}>{info}</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {q.length > 0 && !suggestions.length && !pick ? <Text style={[font.small, { marginTop: -6, marginBottom: 12 }]}>Nenhum exercício do seu treino com esse nome.</Text> : null}
            <Field label="Carga (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder={pick && hist.get(pick.exId) ? 'Última: ' + fmtKg(hist.get(pick.exId).list[0].cargaKg).replace(' kg', '') : 'Ex.: 20'} maxLength={8} />
            <Button title="Salvar registro" onPress={save} busy={busy} />
          </>
        )}
      </Card>

      <Text style={[font.h3, { marginTop: 8, marginBottom: 10 }]}>Minhas cargas</Text>
      {!groups.length ? <Empty icon="barbell-outline" text="Nenhuma carga registrada ainda." /> : null}
      {groups.map(h => {
        const last = h.list[0], first = h.list[h.list.length - 1];
        const diff = Number(last.cargaKg) - Number(first.cargaKg);
        const trend = h.list.length < 2 ? ['Primeiro registro', colors.muted] : diff > 0 ? ['+' + fmtKg(diff) + ' desde ' + fmtDay(first.registradoEm), colors.ok] : diff < 0 ? [fmtKg(diff) + ' desde ' + fmtDay(first.registradoEm), colors.bad] : ['Mesma carga desde ' + fmtDay(first.registradoEm), colors.muted];
        const isOpen = open === h.nome;
        return (
          <Card key={h.nome}>
            <Pressable onPress={() => setOpen(isOpen ? null : h.nome)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{h.nome}</Text>
                <Text style={font.small}>{[h.grupo, h.list.length + ' registro' + (h.list.length > 1 ? 's' : ''), 'última em ' + fmtDay(last.registradoEm)].filter(Boolean).join(' · ')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[font.h3, { color: colors.gold }]}>{fmtKg(last.cargaKg)}</Text>
                <Text style={{ fontSize: 12, color: trend[1] }}>{trend[0]}</Text>
              </View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
            </Pressable>
            {isOpen ? <View style={{ marginTop: 10 }}>{h.list.map(l => <Row key={l.id || l.registradoEm} label={fmtDay(l.registradoEm)} value={fmtKg(l.cargaKg)} />)}</View> : null}
          </Card>
        );
      })}
    </Screen>
  );
}
