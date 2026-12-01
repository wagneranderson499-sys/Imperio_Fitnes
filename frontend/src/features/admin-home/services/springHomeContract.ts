import { field, palette, records, orderedRecords } from '../types';
import type { Content, Version } from '../types';

type Banner = { imagemId: string | null; titulo: string; descricao: string; textoBotao: string; destinoBotao: string; ativo: boolean };
type Feature = { titulo: string; descricao: string; ativo: boolean };
type Contact = { whatsapp: string; waLink: string; instagram: string; igLink: string; endereco: string; horarios: string; outros: string };
type ContentDto = {
  banner: Banner;
  apresentacao: { titulo: string; descricao: string; imagemId: string | null; diferenciais: Feature[] };
  contato: Contact;
  identidade: Record<string, string>;
  galeria: { arquivoId: string; legenda: string; ativo: boolean }[];
  planos: { planoId: string; destaque: boolean }[];
};
type PlanSnapshot = ContentDto['planos'][number] & {
  nomeExibicao: string; precoExibicao: number; descricao: string; periodicidade: string; beneficiosJson: string[];
};
export type SpringVersion = {
  id: string; revisao: number; numeroVersao: number; status: string; publicadaEm: string | null;
  conteudo: Omit<ContentDto, 'planos'> & { planos: PlanSnapshot[] };
};
export type CatalogPlan = { id: string; nome: string; precoAtual: number; descricao: string; periodicidade: string; beneficiosJson: string[] };

export const emptyVersion: Version = { id: null, revisao: 0, conteudo: {} };

function mediaUrl(id: string | null, publicMedia: boolean) {
  return id ? '/api/' + (publicMedia ? 'public' : 'admin') + '/midias/' + encodeURIComponent(id) : '';
}

export function fromSpring(version: SpringVersion, publicMedia = false): Version {
  const { banner, apresentacao, contato, planos, galeria, identidade } = version.conteudo;
  return { ...version, conteudo: {
    banner: { titulo: banner.titulo, descricao: banner.descricao, midia_id: banner.imagemId,
      imagem: mediaUrl(banner.imagemId, publicMedia), texto_botao: banner.textoBotao, destino: banner.destinoBotao, ativo: banner.ativo },
    apresentacao: { ...apresentacao, midia_id: apresentacao.imagemId, imagem: mediaUrl(apresentacao.imagemId, publicMedia) },
    contato: { ...contato, link_whatsapp: contato.waLink, link_instagram: contato.igLink },
    config_visual: identidade,
    planos: planos.map((p, ordem) => ({ id: p.planoId, nome: p.nomeExibicao, descricao: p.descricao,
      valor: p.precoExibicao, periodo: p.periodicidade, beneficios: p.beneficiosJson, ativo: true, destaque: p.destaque, ordem })),
    galeria: galeria.map((g, ordem) => ({ id: g.arquivoId, midia_id: g.arquivoId, legenda: g.legenda,
      imagem: mediaUrl(g.arquivoId, publicMedia), visivel: g.ativo, ordem })),
  } };
}

export function toSpring(content: Content): ContentDto {
  const b = content.banner ?? {};
  const a = content.apresentacao ?? {};
  const c = content.contato ?? {};
  return {
    banner: { imagemId: field(b.midia_id) || null, titulo: field(b.titulo), descricao: field(b.descricao),
      textoBotao: field(b.texto_botao), destinoBotao: field(b.destino), ativo: b.ativo === true },
    apresentacao: { titulo: field(a.titulo), descricao: field(a.descricao), imagemId: field(a.midia_id) || null,
      diferenciais: records(a.diferenciais).map(f => ({
        titulo: field(f.titulo), descricao: field(f.descricao), ativo: f.ativo !== false,
      })) },
    contato: { whatsapp: field(c.whatsapp).replace(/[^+\d]/g, ''), waLink: field(c.link_whatsapp),
      instagram: field(c.instagram), igLink: field(c.link_instagram), endereco: field(c.endereco),
      horarios: field(c.horarios), outros: field(c.outros) },
    identidade: Object.fromEntries(Object.entries(palette).map(([key, [, value]]) => [key, field(content.config_visual?.[key]) || value])),
    galeria: orderedRecords(content.galeria).map(g => ({ arquivoId: field(g.midia_id), legenda: field(g.legenda), ativo: g.visivel !== false })),
    planos: orderedRecords(content.planos).map(p => ({ planoId: field(p.id), destaque: p.destaque === true })),
  };
}

export const initialContent: Content = {
  banner: { titulo: 'TREINE NO SEU RITMO. CONQUISTE SEU IMPÉRIO.', descricao: 'Estrutura, orientação e um ambiente feito para você evoluir todos os dias.', texto_botao: 'Matricule-se agora', destino: '#planos', ativo: true },
  apresentacao: { titulo: 'SOBRE A IMPÉRIO ACADEMIA', descricao: 'Um espaço pensado para quem leva o treino a sério e também para quem está começando. Aqui você encontra acolhimento, orientação e estrutura para alcançar seus objetivos.', diferenciais: [
    {titulo:'Equipamentos',descricao:'Aparelhos e áreas para todos os tipos de treino.',ativo:true},
    {titulo:'Profissionais',descricao:'Equipe pronta para orientar o seu treino.',ativo:true},
    {titulo:'Ambiente',descricao:'Espaço organizado e confortável para treinar.',ativo:true}
  ] },
  contato: { whatsapp:'+559185855804',link_whatsapp:'https://wa.me/559185855804',instagram:'@imperiofitnesssco',link_instagram:'https://www.instagram.com/imperiofitnesssco/',endereco:'Tv. Quintino Bocaiúva, 12 - São Caetano de Odivelas, PA, 68775-000',horarios:'Seg a sex · 06h às 22h\nSáb · 08h às 14h',outros:'' }
};
