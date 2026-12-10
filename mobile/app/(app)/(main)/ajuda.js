import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useData } from '../../../src/data';
import { colors, font } from '../../../src/theme';
import { Button, Card, Heading, Screen, useToast } from '../../../src/ui';

const FAQ = [
  ['Como vejo meu treino?', 'Acesse "Meus treinos" no menu e selecione o treino do dia.'],
  ['Onde encontro minha mensalidade?', 'Em "Meu plano", você vê o vencimento, paga pelo app e consulta as mensalidades.'],
  ['Como funciona o acesso facial?', 'O recurso dependerá da catraca e do processo seguro de cadastro biométrico.'],
];

export default function Ajuda() {
  const { contact } = useData();
  const toast = useToast();
  const [open, setOpen] = useState(null);
  const whats = () =>
    contact
      ? Linking.openURL(contact + '?text=' + encodeURIComponent('Olá! Sou aluno da Império Fitness e queria uma ajuda.'))
      : toast('O contato ainda não foi publicado pela academia. Fale com a recepção.');
  return (
    <Screen>
      <Heading kicker="ATENDIMENTO DIRETO" title="Ajuda e suporte" sub="Fale com a equipe da Império Fitness pelo WhatsApp." />
      <Card>
        <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: '#e9f8ee', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          <Ionicons name="headset" size={30} color="#168a50" />
        </View>
        <Text style={[font.h2, { marginBottom: 8 }]}>Precisa de ajuda?</Text>
        <Text style={[font.muted, { marginBottom: 16 }]}>Para dúvidas sobre treinos, mensalidades, acesso à academia ou seu cadastro, converse diretamente com nossa equipe pelo WhatsApp.</Text>
        <Button title="Conversar no WhatsApp" icon="logo-whatsapp" onPress={whats} style={{ backgroundColor: '#20b36b', alignSelf: 'flex-start' }} />
        <Text style={[font.small, { marginTop: 12 }]}>O atendimento acontece no WhatsApp da academia, fora do app. O tempo de resposta depende da equipe.</Text>
      </Card>
      <Card title="Perguntas frequentes">
        {FAQ.map(([q, a], i) => (
          <View key={q} style={{ borderBottomColor: colors.line, borderBottomWidth: i < FAQ.length - 1 ? 1 : 0, paddingVertical: 12 }}>
            <Pressable onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[font.strong, { flex: 1 }]}>{q}</Text>
              <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
            </Pressable>
            {open === i ? <Text style={[font.muted, { marginTop: 8 }]}>{a}</Text> : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}
