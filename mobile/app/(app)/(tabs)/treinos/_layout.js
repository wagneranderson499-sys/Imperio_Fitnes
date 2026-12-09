import { Stack } from 'expo-router';
import { colors } from '../../../../src/theme';

export default function TreinosLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.gold,
        headerTitleStyle: { color: colors.text, fontWeight: '800' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        headerBackTitle: 'Voltar',
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Treinos' }} />
      <Stack.Screen name="dia" options={{ title: 'Treino' }} />
      <Stack.Screen name="exercicio" options={{ title: 'Exercício' }} />
      <Stack.Screen name="tipos" options={{ title: 'Tipo de treino' }} />
      <Stack.Screen name="dias" options={{ title: 'Meus dias de treino' }} />
    </Stack>
  );
}
