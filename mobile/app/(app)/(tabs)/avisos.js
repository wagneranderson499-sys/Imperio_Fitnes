import { useState } from 'react';
import { Text, View } from 'react-native';
import { post } from '../../../src/api';
import { useData } from '../../../src/data';
import { fmtDay } from '../../../src/format';
import { colors, font } from '../../../src/theme';
import { Badge, Button, Card, Empty, Screen } from '../../../src/ui';

export default function Avisos() {
  const { notices, action, refreshing, pull } = useData();
  const [busy, setBusy] = useState(false);
  const unread = notices.filter(n => !n.lidaEm);

  async function markRead() {
    setBusy(true);
    await action(async () => {
      for (const n of unread) await post('/me/notificacoes/' + n.id + '/leitura');
    }, 'Avisos marcados como lidos.');
    setBusy(false);
  }

  return (
    <Screen refreshing={refreshing} onRefresh={pull}>
      <Text style={font.kicker}>FIQUE POR DENTRO</Text>
      <Text style={[font.title, { marginTop: 4, marginBottom: 14 }]}>Avisos</Text>
      {unread.length ? <Button title="Marcar todos como lidos" variant="outline" small busy={busy} onPress={markRead} style={{ alignSelf: 'flex-start', marginBottom: 14 }} /> : null}
      {!notices.length ? <Empty icon="notifications-off-outline" text="Nenhum aviso por enquanto." /> : null}
      {notices.map(n => (
        <Card key={n.id} style={!n.lidaEm ? { borderColor: colors.gold + '88' } : null}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <Text style={[font.h3, { flex: 1 }]}>{n.titulo}</Text>
            <Badge text={n.lidaEm ? 'Lida' : 'Nova'} tone={n.lidaEm ? 'muted' : 'warn'} />
          </View>
          <Text style={[font.body, { color: colors.muted, marginTop: 6 }]}>{n.mensagem}</Text>
          {n.criadaEm || n.enviadaEm ? <Text style={[font.small, { marginTop: 8 }]}>{fmtDay(n.criadaEm || n.enviadaEm)}</Text> : null}
        </Card>
      ))}
    </Screen>
  );
}
