import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { put } from '../../../../src/api';
import { useData } from '../../../../src/data';
import { DAY_LONG, DAY_ORDER } from '../../../../src/format';
import { colors, font, fonts } from '../../../../src/theme';
import { BackBar, Button, Screen, useToast } from '../../../../src/ui';

export default function Dias() {
  const { weekInfo, action } = useData();
  const toast = useToast();
  const lim = weekInfo?.limiteSemana || 3;
  const [pick, setPick] = useState(() => new Set(weekInfo?.diasTreino || []));
  const [busy, setBusy] = useState(false);

  function toggle(wd) {
    const next = new Set(pick);
    if (next.has(wd)) next.delete(wd);
    else {
      if (next.size >= lim) {
        toast('Seu plano libera ' + lim + ' dias. Desmarque um dia antes de escolher outro.');
        return;
      }
      next.add(wd);
    }
    setPick(next);
  }

  async function save() {
    setBusy(true);
    const ok = await action(() => put('/me/rotina', { dias: [...pick].sort((a, b) => a - b) }), 'Dias de treino salvos.');
    setBusy(false);
    if (ok) router.back();
  }

  return (
    <Screen>
      <BackBar title="Meus dias de treino" sub={'Escolha ' + lim + ' dias'} />
      <Text style={[font.muted, { marginTop: 4, marginBottom: 16 }]}>O seu plano libera {lim} treinos por semana. O treino fica disponível nos dias que você marcar.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {DAY_ORDER.map(wd => {
          const on = pick.has(wd);
          return (
            <Pressable
              key={wd}
              onPress={() => toggle(wd)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: on ? colors.gold : colors.lineStrong, backgroundColor: on ? colors.gold : 'transparent' }}
            >
              <Text style={{ color: on ? colors.goldDark : colors.text, fontFamily: fonts.bold }}>{DAY_LONG[wd].replace('-feira', '')}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[font.muted, { marginVertical: 16 }]}>{pick.size} de {lim} dias marcados</Text>
      <Button title="Salvar meus dias" onPress={save} disabled={pick.size !== lim} busy={busy} />
    </Screen>
  );
}
