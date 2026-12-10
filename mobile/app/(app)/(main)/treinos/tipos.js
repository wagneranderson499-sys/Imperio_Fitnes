import { router } from 'expo-router';
import { useData } from '../../../../src/data';
import Locked from '../../../../src/Locked';
import { BackBar, Screen } from '../../../../src/ui';
import { TypesList } from '../../../../src/workout';

export default function Tipos() {
  const { blocked } = useData();
  if (blocked) return <Locked />;
  return (
    <Screen>
      <BackBar title="Tipo de treino" sub="Escolha o treino que combina com você" />
      <TypesList afterChoose={() => router.back()} />
    </Screen>
  );
}
