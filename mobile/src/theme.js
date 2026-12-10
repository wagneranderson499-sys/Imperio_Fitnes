// Cores e letras da marca, as mesmas do portal do site (Barlow Condensed nos títulos, DM Sans no texto).
export const colors = {
  bg: '#08090b',
  panel: '#18181b',
  panel2: '#141416',
  field: '#222225',
  line: '#2b2b30',
  lineStrong: '#3f3f46',
  text: '#f7f5ef',
  muted: '#a5a5aa',
  faint: '#71717a',
  gold: '#ffc21a',
  goldSoft: '#2b2410',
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

export const fonts = {
  display: 'BarlowCondensed_800ExtraBold',
  displayBold: 'BarlowCondensed_700Bold',
  body: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
};

export const font = {
  title: { fontFamily: fonts.display, fontSize: 34, color: colors.text, textTransform: 'uppercase', lineHeight: 38 },
  h1: { fontFamily: fonts.display, fontSize: 30, color: colors.text, textTransform: 'uppercase', lineHeight: 34 },
  h2: { fontFamily: fonts.display, fontSize: 24, color: colors.text, textTransform: 'uppercase', lineHeight: 28 },
  h3: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, lineHeight: 22 },
  num: { fontFamily: fonts.display, fontSize: 40, color: colors.text, lineHeight: 44 },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 22 },
  strong: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, lineHeight: 22 },
  muted: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, lineHeight: 20 },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.faint, lineHeight: 17 },
  kicker: { fontFamily: fonts.bold, fontSize: 12, color: colors.gold, letterSpacing: 2.6 },
};
