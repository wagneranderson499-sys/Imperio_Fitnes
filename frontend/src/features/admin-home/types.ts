export type Fields = Record<string, unknown>;
export type Content = {
  banner?: Fields;
  apresentacao?: Fields;
  contato?: Fields;
  config_visual?: Fields;
  planos?: Fields[];
  galeria?: Fields[];
};
export type Version = { id: string | null; revisao: number; conteudo: Content; numeroVersao?: number; status?: string; publicadaEm?: string | null };
export type Profile = { id: string; nome: string };

export const sections = {
  inicio: 'Início',
  banner: 'Banner',
  apresentacao: 'Apresentação',
  planos: 'Planos',
  galeria: 'Galeria de fotos',
  contato: 'Contato e redes sociais',
  identidade: 'Identidade visual',
  publicacao: 'Prévia e publicação',
} as const;

export type Section = keyof typeof sections;
export const sectionIds = Object.keys(sections) as Section[];

export const palette = {
  bg: ['Fundo principal', '#08090b'],
  panel: ['Fundo dos cartões', '#151517'],
  panel2: ['Fundo secundário', '#1d1d20'],
  gold: ['Destaque e botões', '#ffc21a'],
  gold2: ['Destaque secundário', '#f5d26b'],
  text: ['Texto principal', '#f7f5ef'],
  muted: ['Texto secundário', '#a5a5aa'],
  border: ['Bordas', '#333337'],
} as const;

export function field(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export function records(value: unknown): Fields[] {
  return Array.isArray(value)
    ? value.filter((item): item is Fields => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    : [];
}

export function sameSnapshot(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((item, index) => sameSnapshot(item, right[index]));
  }
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  const a = left as Fields;
  const b = right as Fields;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && sameSnapshot(a[key], b[key]));
}

export function orderedRecords(value: unknown): Fields[] {
  const order = (item: Fields) => field(item.ordem).trim() && Number.isFinite(Number(item.ordem))
    ? Number(item.ordem) : Infinity;
  return records(value).sort((a, b) => order(a) - order(b));
}

export function webUrl(value: unknown): URL | null {
  try {
    const url = new URL(field(value));
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function imageUrl(value: unknown): string {
  const url = field(value).trim();
  const local = /^\/api\/(admin|public)\/midias\/[a-f\d-]{36}$/i.test(url);
  const demo = import.meta.env.DEV && typeof window !== 'undefined' &&
    url.startsWith('blob:' + window.location.origin + '/');
  return local || demo ? url : webUrl(url)?.href ?? '';
}

export function validate(content: Content): string | null {
  const banner = content.banner ?? {};
  const about = content.apresentacao ?? {};
  const contact = content.contato ?? {};
  const valid = (value: unknown, max: number, required = false) => {
    const text = field(value);
    return (!required || Boolean(text.trim())) && text.length <= max && !/[<>]/.test(text);
  };
  if (!valid(banner.titulo, 200, true) || !valid(banner.descricao, 2000) || !valid(banner.texto_botao, 80, true)) {
    return 'Banner: informe título e texto do botão e respeite os limites de texto.';
  }
  if (!/^(?:#(?:planos|contato|academia)|\/cadastro-login\.html(?:\?plano=[a-f0-9-]{36})?)$/.test(field(banner.destino))) {
    return 'Banner: use #planos, #contato, #academia ou /cadastro-login.html como destino.';
  }
  const features = records(about.diferenciais);
  if (!valid(about.titulo, 200, true) || !valid(about.descricao, 4000) || features.length > 30 ||
      features.some(item => !valid(item.titulo, 160, true) || !valid(item.descricao, 500, true))) {
    return 'Apresentação: informe o título e os textos de cada diferencial. O limite é de 30 diferenciais.';
  }
  const phone = field(contact.whatsapp).trim().replace(/[\s().-]/g, '');
  if (phone && !/^\+?\d{10,15}$/.test(phone)) {
    return 'Contato: informe um número de WhatsApp com 10 a 15 dígitos.';
  }
  const whatsapp = field(contact.link_whatsapp);
  if (whatsapp && (!/^https:\/\/wa\.me\/\d{10,15}$/.test(whatsapp) ||
      (phone && whatsapp !== 'https://wa.me/' + phone.replace(/^\+/, '')))) {
    return 'Contato: use um link HTTPS de wa.me com o número de telefone.';
  }
  if (contact.link_instagram && !/^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9._/]{1,100}$/.test(field(contact.link_instagram))) {
    return 'Contato: informe um link HTTPS do Instagram.';
  }
  if (!valid(contact.instagram, 80) || !valid(contact.endereco, 500) || !valid(contact.horarios, 1000) || !valid(contact.outros, 500)) {
    return 'Contato: confira os limites de texto dos campos.';
  }
  const photos = records(content.galeria);
  if (photos.length > 50 || photos.some(photo => !valid(photo.legenda, 200, true)) ||
      new Set(photos.map(photo => photo.midia_id)).size !== photos.length) {
    return 'Galeria: use até 50 imagens diferentes, cada uma com legenda de até 200 caracteres.';
  }
  if (records(content.planos).length > 30) return 'Planos: selecione até 30 planos.';
  return null;
}
