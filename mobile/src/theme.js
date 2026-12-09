// Cores da marca, as mesmas do site.
export const colors = {
  bg: '#08090b',
  panel: '#151517',
  field: '#1d1d20',
  line: '#2a2a2e',
  lineStrong: '#3f3f46',
  text: '#f7f5ef',
  muted: '#a1a1aa',
  faint: '#71717a',
  gold: '#ffc21a',
  goldDark: '#14120a',
  ok: '#86efac',
  okBg: '#13301d',
  warn: '#fcd34d',
  warnBg: '#33280b',
  bad: '#fca5a5',
  badBg: '#301b1d',
};

export const tone = {
  ok: { fg: colors.ok, bg: colors.okBg },
  warn: { fg: colors.warn, bg: colors.warnBg },
  bad: { fg: colors.bad, bg: colors.badBg },
  muted: { fg: colors.muted, bg: colors.field },
};

export const font = {
  title: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: 0.3 },
  h2: { fontSize: 20, fontWeight: '800', color: colors.text },
  h3: { fontSize: 16, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  small: { fontSize: 12, color: colors.faint, lineHeight: 17 },
  kicker: { fontSize: 11, fontWeight: '800', color: colors.gold, letterSpacing: 1.2 },
};
