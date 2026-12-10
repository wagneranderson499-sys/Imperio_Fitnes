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
  title: { fontFamily: fonts.display, fontSize: 29, color: colors.text, textTransform: 'uppercase', lineHeight: 32 },
  h1: { fontFamily: fonts.display, fontSize: 25, color: colors.text, textTransform: 'uppercase', lineHeight: 29 },
  h2: { fontFamily: fonts.display, fontSize: 21, color: colors.text, textTransform: 'uppercase', lineHeight: 25 },
  h3: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, lineHeight: 20 },
  num: { fontFamily: fonts.display, fontSize: 32, color: colors.text, lineHeight: 36 },
  body: { fontFamily: fonts.body, fontSize: 14, color: colors.text, lineHeight: 20 },
  strong: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, lineHeight: 20 },
  muted: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, lineHeight: 19 },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.faint, lineHeight: 17 },
  kicker: { fontFamily: fonts.bold, fontSize: 11, color: colors.gold, letterSpacing: 2.2 },
};
