import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font } from './theme';
import { Button, Screen } from './ui';

/** Treinos e evolução fecham quando o mês de treino acabou e o prazo de 5 dias passou. */
export default function Locked() {
  return (
    <Screen>
      <View style={{ alignItems: 'center', paddingTop: 40 }}>
        <Ionicons name="lock-closed" size={44} color={colors.gold} />
        <Text style={[font.h2, { marginTop: 16, textAlign: 'center' }]}>Seu plano precisa ser renovado</Text>
        <Text style={[font.muted, { marginTop: 8, textAlign: 'center', marginBottom: 24 }]}>
          Os treinos ficam indisponíveis até o pagamento da mensalidade. Você ainda pode ver o seu plano, pagar e falar com a academia.
        </Text>
        <Button title="Ver meu plano e renovar" onPress={() => router.navigate('/plano')} style={{ alignSelf: 'stretch' }} />
      </View>
    </Screen>
  );
}
