import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useData } from '../../../src/data';
import { initials } from '../../../src/format';
import { colors } from '../../../src/theme';

function ProfileButton() {
  const { profile } = useData();
  return (
    <Pressable
      onPress={() => router.push('/perfil')}
      accessibilityRole="button"
      accessibilityLabel="Abrir meu perfil"
      hitSlop={8}
      style={{ marginRight: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: colors.goldDark, fontWeight: '800' }}>{initials(profile.nome)}</Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  const { notices, blocked } = useData();
  const unread = notices.filter(n => !n.lidaEm).length;
  const icon = (name, lockable) => ({ color, size }) => <Ionicons name={lockable && blocked ? 'lock-closed' : name} color={color} size={size} />;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontWeight: '800' },
        headerShadowVisible: false,
        headerRight: () => <ProfileButton />,
        tabBarStyle: { backgroundColor: '#0d0e10', borderTopColor: colors.line },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.faint,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="treinos" options={{ title: 'Treinos', headerShown: false, tabBarIcon: icon('barbell', true) }} />
      <Tabs.Screen name="evolucao" options={{ title: 'Evolução', tabBarIcon: icon('trending-up', true) }} />
      <Tabs.Screen name="plano" options={{ title: 'Meu plano', tabBarIcon: icon('card') }} />
      <Tabs.Screen
        name="avisos"
        options={{ title: 'Avisos', tabBarIcon: icon('notifications'), tabBarBadge: unread ? unread : undefined, tabBarBadgeStyle: { backgroundColor: colors.gold, color: colors.goldDark } }}
      />
    </Tabs>
  );
}
