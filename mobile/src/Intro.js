// Tela de abertura: logo no centro, boas-vindas e uma barra correndo enquanto o app carrega os
// dados do aluno. Some com um esmaecimento quando tudo está pronto.
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from './theme';

export const INTRO_MIN_MS = 2200;

export default function Intro({ waking, leaving, onGone }) {
  const insets = useSafeAreaInsets();
  const logo = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 7, tension: 40, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    const pulse = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    const run = Animated.loop(Animated.timing(bar, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }));
    pulse.start();
    run.start();
    return () => {
      pulse.stop();
      run.stop();
    };
  }, [logo, text, ring, bar]);

  useEffect(() => {
    if (leaving) Animated.timing(out, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onGone && onGone());
  }, [leaving, out, onGone]);

  const logoStyle = { opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }] };
  const textStyle = { opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };
  const ringStyle = { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }] };
  const barStyle = { transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-90, 180] }) }] };

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: out }]} accessibilityLabel="Carregando a Império Fitness" accessibilityRole="progressbar">
      <View style={styles.glow} />
      <View style={styles.center}>
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[styles.ring, ringStyle]} />
          <Animated.Image source={require('../assets/icon.png')} style={[styles.logo, logoStyle]} accessibilityIgnoresInvertColors />
        </View>
        <Animated.View style={[{ alignItems: 'center', marginTop: 30 }, textStyle]}>
          <Text style={styles.kicker}>BEM-VINDO À</Text>
          <Text style={styles.title}>
            IMPÉRIO <Text style={{ color: colors.gold }}>FITNESS</Text>
          </Text>
          <Text style={styles.sub}>ACADEMIA</Text>
        </Animated.View>
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 34 }]}>
        <View style={styles.track}>
          <Animated.View style={[styles.runner, barStyle]} />
        </View>
        <Text style={styles.status}>{waking ? 'O servidor está acordando. Isso pode levar até 2 minutos.' : 'Preparando o seu treino…'}</Text>
        <Text style={styles.foot}>Seu espaço, sua evolução.</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#000', zIndex: 10 },
  glow: { position: 'absolute', alignSelf: 'center', top: '22%', width: 340, height: 340, borderRadius: 170, backgroundColor: colors.gold, opacity: 0.06 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  ring: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: colors.gold },
  logo: { width: 150, height: 150, borderRadius: 75 },
  kicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 4, color: colors.muted },
  title: { fontFamily: fonts.display, fontSize: 36, letterSpacing: 1.5, color: colors.text, marginTop: 6 },
  sub: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 7, color: colors.faint, marginTop: 4 },
  bottom: { alignItems: 'center', paddingHorizontal: 40 },
  track: { width: 180, height: 3, borderRadius: 2, backgroundColor: '#1f1f23', overflow: 'hidden' },
  runner: { width: 90, height: 3, borderRadius: 2, backgroundColor: colors.gold },
  status: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 14, textAlign: 'center' },
  foot: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 2, color: '#52525b', marginTop: 10, textTransform: 'uppercase' },
});
