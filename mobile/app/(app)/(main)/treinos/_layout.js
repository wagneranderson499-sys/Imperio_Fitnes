import { Stack } from 'expo-router';
import { colors } from '../../../../src/theme';

// As telas de treino têm a própria barra de voltar, como no portal.
export default function TreinosLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
