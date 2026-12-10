import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Image, Pressable, Text, View } from 'react-native';
import { imageSource } from '../../../../src/api';
import { useData } from '../../../../src/data';
import { exInfo, officialSheet, sheetDays, ytId } from '../../../../src/format';
import Locked from '../../../../src/Locked';
import { colors, font, fonts } from '../../../../src/theme';
import { BackBar, Button, Empty, Screen } from '../../../../src/ui';
import { Chips } from '../../../../src/workout';

function Box({ icon, label, value }) {
  return (
    <View style={{ width: '48%', backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 12 }}>
      <Ionicons name={icon} size={18} color={colors.gold} />
      <Text style={[font.small, { marginTop: 6 }]}>{label}</Text>
      <Text style={[font.h3, { marginTop: 2 }]}>{value}</Text>
    </View>
  );
}

export default function Exercicio() {
  const { d, id } = useLocalSearchParams();
  const { sheets, exercises, blocked } = useData();
  if (blocked) return <Locked />;
  const w = officialSheet(sheets);
  const items = w ? sheetDays(w).list.filter(e => e.diaTreino === d) : [];
  const i = items.findIndex(e => e.id === id);
  const e = items[i];
  if (!e) return <Screen><Empty text="Exercício não encontrado." /></Screen>;
  const x = exInfo(e, exercises);
  const yt = ytId(x.video);
  const img = imageSource(x.img);
  const img2 = imageSource(x.img2);
  const watch = () => WebBrowser.openBrowserAsync(yt ? 'https://www.youtube.com/watch?v=' + yt + (x.vi ? '&t=' + x.vi + 's' : '') : x.video);
  const go = to => router.setParams({ id: items[to].id });

  return (
    <>
      <Screen padded={false}>
        <View style={{ paddingHorizontal: 18, paddingTop: 18 }}>
          <BackBar title={'Treino ' + d} sub={'Exercício ' + (i + 1) + ' de ' + items.length} />
        </View>
        {yt ? (
          <Pressable onPress={watch} accessibilityRole="button" accessibilityLabel={'Assistir vídeo: ' + x.nome} style={{ aspectRatio: 16 / 9, backgroundColor: '#000' }}>
            <Image source={{ uri: 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg' }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="play" size={30} color={colors.goldDark} />
              </View>
              <Text style={{ color: '#fff', marginTop: 10, fontFamily: fonts.bold }}>Toque para assistir</Text>
            </View>
          </Pressable>
        ) : img ? (
          <View style={{ flexDirection: 'row', backgroundColor: '#fff' }}>
            <Image source={img} style={{ flex: 1, aspectRatio: 1 }} resizeMode="contain" accessibilityLabel={x.nome + ': posição inicial'} />
            {img2 ? <Image source={img2} style={{ flex: 1, aspectRatio: 1 }} resizeMode="contain" accessibilityLabel={x.nome + ': posição final'} /> : null}
          </View>
        ) : null}
        <View style={{ padding: 18 }}>
          <Text style={font.title}>{x.nome}</Text>
          <Chips items={x.grupo ? [x.grupo] : []} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 16 }}>
            <Box icon="layers-outline" label="Séries" value={String(e.series)} />
            <Box icon="repeat" label="Repetições" value={String(e.repeticoes)} />
            <Box icon="barbell-outline" label="Carga" value={Number(e.cargaInicialKg) > 0 ? e.cargaInicialKg + ' kg' : 'Livre'} />
            <Box icon="timer-outline" label="Descanso" value={(e.descansoSeg ?? 60) + ' seg'} />
          </View>
          <Text style={[font.h3, { marginTop: 20, marginBottom: 6 }]}>Como executar</Text>
          <Text style={[font.body, { color: colors.muted }]}>{x.instr || 'Peça orientação ao instrutor da academia.'}</Text>
          {x.video ? <Button title={yt ? 'Abrir no YouTube' : 'Assistir vídeo'} variant="outline" icon="open-outline" onPress={watch} style={{ marginTop: 16 }} /> : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            {i > 0 ? <Button title="‹ Anterior" variant="outline" onPress={() => go(i - 1)} style={{ flex: 1 }} /> : <View style={{ flex: 1 }} />}
            {i < items.length - 1 ? <Button title="Próximo ›" variant="outline" onPress={() => go(i + 1)} style={{ flex: 1 }} /> : <View style={{ flex: 1 }} />}
          </View>
          {x.img?.kind === 'site' && !yt ? <Text style={[font.small, { marginTop: 14 }]}>Fotos: Free Exercise DB (domínio público).</Text> : null}
        </View>
      </Screen>
    </>
  );
}
