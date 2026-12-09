import { router } from 'expo-router';
import { Text } from 'react-native';
import { useData } from '../../../../src/data';
import Locked from '../../../../src/Locked';
import { font } from '../../../../src/theme';
import { Screen } from '../../../../src/ui';
import { TypesList } from '../../../../src/workout';

export default function Tipos() {
  const { blocked } = useData();
  if (blocked) return <Locked />;
  return (
    <Screen>
      <Text style={[font.title, { marginBottom: 8 }]}>TROCAR TIPO DE TREINO</Text>
      <TypesList afterChoose={() => router.back()} />
    </Screen>
  );
}
