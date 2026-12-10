// Peças de tela usadas em todo o app.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { API_URL, authHeaders } from './api';
import { colors, font, fonts, tone as tones } from './theme';

export function Screen({ children, refreshing, onRefresh, padded = true, scroll = true, style }) {
  const insets = useSafeAreaInsets();
  if (!scroll) return <View style={[styles.screen, padded && styles.pad, style]}>{children}</View>;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[padded && styles.pad, { paddingBottom: 32 + insets.bottom }, style]}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.gold} colors={[colors.gold]} /> : undefined}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Cabeçalho de página igual ao do portal: chamada dourada, título grande e subtítulo. */
export function Heading({ kicker, title, sub, pill }) {
  return (
    <View style={{ marginBottom: 18 }}>
      {kicker ? <Text style={font.kicker}>{kicker}</Text> : null}
      <Text style={[font.title, { marginTop: 6 }]}>{title}</Text>
      {sub || pill ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
          {sub ? <Text style={[font.muted, { flexShrink: 1, fontSize: 14 }]}>{sub}</Text> : null}
          {pill ? <Pill text={pill} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function Pill({ text }) {
  return (
    <View style={{ backgroundColor: colors.goldSoft, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 }}>
      <Text style={{ color: colors.gold, fontFamily: fonts.bold, fontSize: 13 }}>{text}</Text>
    </View>
  );
}

/** Cartão de número do Início: rótulo, valor grande e ícone dourado à direita. */
export function StatCard({ label, value, icon, small }) {
  return (
    <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[font.muted, { fontSize: 14 }]}>{label}</Text>
        <Text style={[font.num, small && { fontSize: 24, lineHeight: 28 }, { marginTop: 2 }]} numberOfLines={2}>{value}</Text>
      </View>
      <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={22} color={colors.gold} />
      </View>
    </View>
  );
}

/** Barra de voltar das telas de treino (como no portal): seta, título e subtítulo no centro. */
export function BackBar({ title, sub, onBack }) {
  return (
    <View style={styles.backBar}>
      <Pressable onPress={onBack || (() => router.back())} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} style={styles.backBtn}>
        <Ionicons name="chevron-back" size={22} color={colors.gold} />
      </Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={[font.h2, { fontSize: 18, lineHeight: 22 }]} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={font.small} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <View style={{ width: 42 }} />
    </View>
  );
}

/** Foto de perfil (guardada no servidor) ou as iniciais em dourado. */
export function Avatar({ profile, size = 40 }) {
  const [failed, setFailed] = useState(false);
  const ini = String(profile?.nome || 'A').split(' ').filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' };
  if (profile?.fotoEm && !failed)
    return (
      <View style={box}>
        <Image source={{ uri: API_URL + '/me/foto?v=' + encodeURIComponent(profile.fotoEm), headers: authHeaders() }} style={{ width: size, height: size }} onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
      </View>
    );
  return (
    <View style={box}>
      <Text style={{ color: colors.goldDark, fontFamily: fonts.bold, fontSize: size * 0.36 }}>{ini}</Text>
    </View>
  );
}

export function Card({ title, children, style }) {
  return (
    <View style={[styles.card, style]}>
      {title ? <Text style={[font.h3, { marginBottom: 10 }]}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', disabled, busy, icon, style, small, accessibilityLabel }) {
  const v = variant === 'outline' ? styles.btnOutline : variant === 'danger' ? styles.btnDanger : variant === 'ghost' ? styles.btnGhost : styles.btnPrimary;
  const txt = variant === 'primary' ? colors.goldDark : variant === 'danger' ? '#fff' : variant === 'ghost' ? colors.gold : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      onPress={disabled || busy ? undefined : onPress}
      style={({ pressed }) => [styles.btn, small && styles.btnSmall, v, (disabled || busy) && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}
    >
      {busy ? <ActivityIndicator color={txt} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={txt} /> : null}
          <Text style={[styles.btnText, small && { fontSize: 13 }, { color: txt }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({ label, hint, error, style, ...props }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.faint} selectionColor={colors.gold} style={[styles.input, props.editable === false && { opacity: 0.6 }, style]} {...props} />
      {hint ? <Text style={[font.small, { marginTop: 6 }]}>{hint}</Text> : null}
      {error ? <Text style={[font.small, { marginTop: 6, color: colors.bad }]}>{error}</Text> : null}
    </View>
  );
}

export function PasswordField({ label, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View>
        <TextInput
          placeholderTextColor={colors.faint}
          selectionColor={colors.gold}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={64}
          style={[styles.input, { paddingRight: 84 }]}
          {...props}
        />
        <Pressable
          onPress={() => setShow(s => !s)}
          accessibilityRole="button"
          accessibilityLabel={show ? 'Ocultar senha' : 'Mostrar senha'}
          style={styles.passToggle}
          hitSlop={8}
        >
          <Text style={{ color: colors.gold, fontFamily: fonts.bold, fontSize: 13 }}>{show ? 'Ocultar' : 'Mostrar'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={[font.muted, { flex: 1 }]}>{label}</Text>
      <Text style={[font.strong, { textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}

export function Badge({ text, tone = 'muted' }) {
  const t = tones[tone] || tones.muted;
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={{ color: t.fg, fontSize: 12, fontFamily: fonts.bold }}>{text}</Text>
    </View>
  );
}

export function Notice({ tone = 'warn', text, children }) {
  const t = tones[tone] || tones.warn;
  return (
    <View style={[styles.notice, { backgroundColor: t.bg, borderColor: t.fg + '55' }]}>
      <Ionicons name={tone === 'ok' ? 'checkmark-circle' : 'alert-circle'} size={18} color={t.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {text ? <Text style={{ color: t.fg, fontSize: 14, lineHeight: 20, fontFamily: fonts.body }}>{text}</Text> : null}
        {children}
      </View>
    </View>
  );
}

export function Loading({ text, sub }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.gold} size="large" />
      {text ? <Text style={[font.h3, { marginTop: 16, textAlign: 'center' }]}>{text}</Text> : null}
      {sub ? <Text style={[font.muted, { marginTop: 8, textAlign: 'center' }]}>{sub}</Text> : null}
    </View>
  );
}

export function Empty({ icon = 'information-circle-outline', text }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Ionicons name={icon} size={34} color={colors.faint} />
      <Text style={[font.muted, { marginTop: 10, textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}

/** Janela que sobe de baixo (confirmações, pagamento, formulários curtos). */
export function Sheet({ visible, onClose, title, sub, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.shade} onPress={onClose} accessibilityLabel="Fechar" />
        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.grip} />
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 620 }}>
            {title ? <Text style={[font.h2, { marginBottom: 4 }]}>{title}</Text> : null}
            {sub ? <Text style={[font.muted, { marginBottom: 14 }]}>{sub}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Aviso rápido no rodapé ("Salvo.", erros).
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState('');
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);
  const insets = useSafeAreaInsets();
  const show = useCallback(text => {
    setMsg(String(text || ''));
    clearTimeout(timer.current);
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    timer.current = setTimeout(() => Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 3800);
  }, [opacity]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <Animated.View pointerEvents="none" style={[styles.toast, { opacity, bottom: 90 + insets.bottom }]} accessibilityLiveRegion="polite">
        <Text style={{ color: colors.text, fontSize: 14, textAlign: 'center', fontFamily: fonts.medium }}>{msg}</Text>
      </Animated.View>
    </ToastContext.Provider>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 18 },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 12 },
  btn: { minHeight: 48, borderRadius: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 38, paddingHorizontal: 12, borderRadius: 10 },
  btnPrimary: { backgroundColor: colors.gold },
  btnOutline: { borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: 'transparent' },
  btnDanger: { backgroundColor: '#b91c1c' },
  btnGhost: { backgroundColor: 'transparent' },
  btnText: { fontSize: 15, fontFamily: fonts.bold },
  label: { color: colors.text, fontFamily: fonts.bold, fontSize: 14, marginBottom: 6 },
  input: { backgroundColor: colors.field, borderColor: colors.lineStrong, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontSize: 15, fontFamily: fonts.body },
  passToggle: { position: 'absolute', right: 6, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  badge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  notice: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 12 },
  shade: { flex: 1, backgroundColor: '#000a' },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, borderTopColor: colors.gold, borderTopWidth: 2 },
  grip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginBottom: 14 },
  backBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 12, marginBottom: 16, borderBottomColor: colors.gold, borderBottomWidth: 2 },
  backBtn: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', left: 20, right: 20, backgroundColor: '#1f1f23', borderColor: colors.lineStrong, borderWidth: 1, borderRadius: 14, padding: 14 },
});
