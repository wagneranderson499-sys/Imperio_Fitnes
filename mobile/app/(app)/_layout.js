import { Redirect, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Intro, { INTRO_MIN_MS } from '../../src/Intro';
import { useAuth } from '../../src/auth';
import { DataProvider, useData } from '../../src/data';
import { colors, font } from '../../src/theme';
import { Button } from '../../src/ui';

function Gate() {
  const { ready, waking, error, boot } = useData();
  const { logout } = useAuth();
  // A abertura fica pelo menos INTRO_MIN_MS na tela, mesmo se os dados chegarem antes.
  const [minDone, setMinDone] = useState(false);
  const [introGone, setIntroGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), INTRO_MIN_MS);
    return () => clearTimeout(t);
  }, []);
  if (!ready && error)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 28 }}>
        <Text style={[font.h2, { textAlign: 'center' }]}>Não foi possível abrir agora.</Text>
        <Text style={[font.muted, { textAlign: 'center', marginTop: 8, marginBottom: 22 }]}>{error}</Text>
        <Button title="Tentar de novo" onPress={boot} />
        <Button title="Sair da conta" variant="ghost" onPress={logout} style={{ marginTop: 8 }} />
      </View>
    );
  // Uma só abertura do começo ao fim: some quando os dados chegaram e o tempo mínimo passou.
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {ready ? <AppStack /> : null}
      {!introGone ? <Intro waking={!ready && waking} leaving={ready && minDone} onGone={() => setIntroGone(true)} /> : null}
    </View>
  );
}

function AppStack() {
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
      <Stack.Screen name="(main)" options={{ headerShown: false }} />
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
