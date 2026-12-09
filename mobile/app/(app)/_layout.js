import { Redirect, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { useAuth } from '../../src/auth';
import { DataProvider, useData } from '../../src/data';
import { colors, font } from '../../src/theme';
import { Button, Loading } from '../../src/ui';

function Gate() {
  const { ready, waking, error, boot } = useData();
  const { logout } = useAuth();
  if (!ready) {
    if (error)
      return (
        <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 28 }}>
          <Text style={[font.h2, { textAlign: 'center' }]}>Não foi possível abrir agora.</Text>
          <Text style={[font.muted, { textAlign: 'center', marginTop: 8, marginBottom: 22 }]}>{error}</Text>
          <Button title="Tentar de novo" onPress={boot} />
          <Button title="Sair da conta" variant="ghost" onPress={logout} style={{ marginTop: 8 }} />
        </View>
      );
    return (
      <Loading
        text={waking ? 'Abrindo o seu painel…' : 'Carregando…'}
        sub={waking ? 'O servidor estava em pausa e está acordando. Isso pode levar até 2 minutos. Esta tela atualiza sozinha.' : undefined}
      />
    );
  }
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.gold,
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        headerBackTitle: 'Voltar',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="perfil" options={{ title: 'Meu perfil' }} />
      <Stack.Screen name="privacidade-app" options={{ title: 'Privacidade' }} />
    </Stack>
  );
}

export default function AppLayout() {
  const { status } = useAuth();
  if (status !== 'in') return <Redirect href="/entrar" />;
  return (
    <DataProvider>
      <Gate />
    </DataProvider>
  );
}
