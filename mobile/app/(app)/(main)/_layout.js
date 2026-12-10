// Moldura do app igual à do portal: barra de cima (menu, saudação, sino e foto) e o menu lateral
// esquerdo com as mesmas seções do site.
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Dimensions, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/auth';
import { useData } from '../../../src/data';
import { colors, fonts } from '../../../src/theme';
import { Avatar, Button } from '../../../src/ui';

const SECTIONS = [
  ['/inicio', 'home-outline', 'Início'],
  ['/treinos', 'barbell-outline', 'Meus treinos'],
  ['/evolucao', 'trending-up-outline', 'Minha evolução'],
  ['/plano', 'wallet-outline', 'Meu plano'],
  ['/avisos', 'notifications-outline', 'Notificações'],
  ['/perfil', 'person-circle-outline', 'Meu perfil'],
  ['/ajuda', 'headset-outline', 'Ajuda e suporte'],
];
const LOCKABLE = ['/treinos', '/evolucao'];
const WIDTH = Math.min(320, Dimensions.get('window').width * 0.84);

function Drawer({ open, onClose }) {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { profile, blocked } = useData();
  const { logout } = useAuth();
  const x = useRef(new Animated.Value(-WIDTH)).current;
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) {
      setVisible(true);
      Animated.timing(x, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    } else Animated.timing(x, { toValue: -WIDTH, duration: 180, useNativeDriver: true }).start(() => setVisible(false));
  }, [open, x]);

  const go = to => {
    onClose();
    if (!path.startsWith(to)) router.replace(to);
  };
  const leave = () =>
    Alert.alert('Sair da conta?', 'Você vai precisar do e-mail e da senha para entrar de novo neste celular.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => { onClose(); logout(); } },
    ]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: '#000b' }} onPress={onClose} accessibilityLabel="Fechar o menu" />
      <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: WIDTH, backgroundColor: '#0d0e10', borderRightColor: colors.line, borderRightWidth: 1, transform: [{ translateX: x }], paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 28 }}>
            <Image source={require('../../../assets/icon.png')} style={{ width: 46, height: 46, borderRadius: 23 }} />
            <View>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text, letterSpacing: 1 }}>IMPÉRIO</Text>
              <Text style={{ fontFamily: fonts.bold, fontSize: 10, color: colors.muted, letterSpacing: 2 }}>FITNESS · ALUNO</Text>
            </View>
          </View>
          <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: colors.faint, letterSpacing: 2, marginBottom: 10 }}>MINHA ÁREA</Text>
          {SECTIONS.map(([to, icon, name]) => {
            const active = path.startsWith(to);
            return (
              <Pressable
                key={to}
                onPress={() => go(to)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14, borderRadius: 14, marginBottom: 4, backgroundColor: active ? colors.gold : pressed ? colors.field : 'transparent' }]}
              >
                <Ionicons name={icon} size={21} color={active ? colors.goldDark : colors.muted} />
                <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: 15, color: active ? colors.goldDark : colors.text }}>{name}</Text>
                {blocked && LOCKABLE.includes(to) ? <Ionicons name="lock-closed" size={15} color={active ? colors.goldDark : colors.faint} /> : null}
              </Pressable>
            );
          })}
          <View style={{ borderTopColor: colors.line, borderTopWidth: 1, marginTop: 24, paddingTop: 20 }}>
            <Button title="Sair da conta" variant="outline" small onPress={leave} />
            <Text style={{ fontFamily: fonts.bold, color: colors.text, marginTop: 14 }}>{profile.nome}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.faint, fontSize: 13 }}>Área do aluno</Text>
          </View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

function TopBar({ onMenu }) {
  const insets = useSafeAreaInsets();
  const { profile, notices } = useData();
  const unread = notices.some(n => !n.lidaEm);
  const first = String(profile.nome || 'Aluno').split(' ')[0];
  const square = { width: 50, height: 50, borderRadius: 16, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.panel2, alignItems: 'center', justifyContent: 'center' };
  return (
    <View style={{ paddingTop: insets.top + 6, paddingBottom: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomColor: colors.line, borderBottomWidth: 1, backgroundColor: colors.bg }}>
      <Pressable onPress={onMenu} accessibilityRole="button" accessibilityLabel="Abrir o menu" style={square}>
        <Ionicons name="menu" size={24} color={colors.gold} />
      </Pressable>
      <Text style={{ flex: 1, textAlign: 'right', fontFamily: fonts.body, fontSize: 15, color: colors.muted }} numberOfLines={1}>Olá, {first}</Text>
      <Pressable onPress={() => router.replace('/avisos')} accessibilityRole="button" accessibilityLabel={unread ? 'Notificações, há avisos novos' : 'Notificações'} style={square}>
        <Ionicons name="notifications-outline" size={22} color={colors.gold} />
        {unread ? <View style={{ position: 'absolute', top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: '#e58b57' }} /> : null}
      </Pressable>
      <Pressable onPress={() => router.replace('/perfil')} accessibilityRole="button" accessibilityLabel="Meu perfil">
        <Avatar profile={profile} size={50} />
      </Pressable>
    </View>
  );
}

export default function MainLayout() {
  const [menu, setMenu] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar onMenu={() => setMenu(true)} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }} />
      <Drawer open={menu} onClose={() => setMenu(false)} />
    </View>
  );
}
