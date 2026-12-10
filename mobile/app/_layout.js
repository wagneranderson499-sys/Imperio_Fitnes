import { BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, useFonts } from '@expo-google-fonts/dm-sans';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/auth';
import { colors } from '../src/theme';
import { ToastProvider } from '../src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { status } = useAuth();
  // Mesmas letras do portal. Se a fonte falhar, o app abre com a do sistema.
  const [loaded, error] = useFonts({ BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  const ready = status !== 'loading' && (loaded || !!error);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(app)" />
    </Stack>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <StatusBar style="light" />
          <Root />
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
