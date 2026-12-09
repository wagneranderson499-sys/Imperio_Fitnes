import type { CSSProperties } from 'react';
import { field, imageUrl, orderedRecords, palette, records, webUrl } from '../types';
import type { Content, Fields } from '../types';
import { Image } from './Controls';

// Fotos que acompanham o site: a Home pública mostra estas enquanto a galeria daqui estiver vazia.
export const DEFAULT_GALLERY = [
  ['/img/fachada-academia.jpeg', 'Fachada da Império Fitness Academia'],
  ['/img/sala-musculacao.jpeg', 'Salão amplo de musculação'],
  ['/img/area-de-treino.jpeg', 'Área de treino com equipamentos'],
  ['/img/equipamentos.jpeg', 'Equipamentos de musculação'],
  ['/img/pesos-livres.jpeg', 'Pesos livres e cuidado com a limpeza'],
  ['/img/academia-iluminada.jpeg', 'Ambiente de treino iluminado'],
] as const;

export function themeValue(theme: Fields | undefined, key: keyof typeof palette) {
  const value = field(theme?.[key]);
  return /^#[\da-f]{6}$/i.test(value) ? value : palette[key][1];
}

export function HomePreview({ content, only }: { content: Content; only?: 'banner' | 'apresentacao' | 'contato' | 'planos' | 'galeria' }) {
  const { banner = {}, apresentacao = {}, contato = {}, config_visual } = content;
  const style = Object.fromEntries(Object.keys(palette).map(key => [
    '--preview-' + key, themeValue(config_visual, key as keyof typeof palette),
  ])) as CSSProperties;
  const hasContent = only || Object.keys(content).length > 0;
  const plans = only && only !== 'planos' ? [] : orderedRecords(content.planos).filter(plan => plan.ativo === true);
  const photos = only && only !== 'galeria' ? [] : orderedRecords(content.galeria).filter(photo => photo.visivel !== false);
  const whatsapp = webUrl(contato.link_whatsapp);
  const instagram = webUrl(contato.link_instagram);

  return <div className="ah-preview" style={style}>
    {!hasContent && <p>Nenhum conteúdo para mostrar.</p>}
    {(!only || only === 'banner') && (banner.ativo === true || only === 'banner') && <>
      {only === 'banner' && <div className="ah-preview-state" role="status">{banner.ativo === true ? 'Banner ativo · aparece na Home após publicação' : 'Banner inativo · visível apenas nesta edição'}</div>}
      <section className="ah-preview-banner ah-preview-hero" style={{backgroundImage: 'linear-gradient(90deg, #08090bf5 0%, #08090bd6 45%, #08090b35 100%), url(' + JSON.stringify(imageUrl(banner.imagem) || '/img/hero.jpg') + ')'}}>
        <div className="ah-preview-hero-copy">
          <small>IMPÉRIO ACADEMIA</small>
          <h3>{field(banner.titulo) || 'Título do banner'}</h3>
          <p>{field(banner.descricao) || (only === 'banner' ? 'A descrição aparecerá aqui.' : '')}</p>
          {Boolean(banner.texto_botao) && <span className="ah-preview-cta">{field(banner.texto_botao)}</span>}
        </div>
      </section>
    </>}
    {(!only || only === 'apresentacao') && (only || Object.keys(apresentacao).length > 0) && <section>
      <figure className="ah-preview-about-photo"><img src={imageUrl(apresentacao.imagem) || "/img/hero.jpg"} alt="Imagem institucional" /><figcaption>CONHEÇA A NOSSA ESTRUTURA</figcaption></figure>
      <small>A ACADEMIA</small>
      <h3>{field(apresentacao.titulo) || "Título da apresentação"}</h3><p>{field(apresentacao.descricao)}</p>
      {records(apresentacao.diferenciais).filter(item => item.ativo !== false).map((item, index) => (
        <div className="ah-preview-detail" key={field(item.id) || index}><small>{String(index+1).padStart(2,"0")} </small><strong>{field(item.titulo)}</strong><p>{field(item.descricao)}</p></div>
      ))}
      {Boolean(contato.horarios) && <p><strong>Horários de funcionamento</strong><br />{field(contato.horarios)}</p>}
    </section>}
    {(!only || only === 'planos') && (plans.length > 0 || only === 'planos') && <section>
      <small>PLANOS E MATRÍCULAS</small><h3>ESCOLHA SEU PLANO</h3>{!plans.length && <p>Nenhum plano selecionado.</p>}
      <div className="ah-preview-plans">
        {plans.map((plan, index) => <article className={plan.destaque === true ? "ah-preview-detail ah-preview-plan featured" : "ah-preview-detail ah-preview-plan"} key={field(plan.id) || index}>
          {plan.destaque === true && <small>Destaque</small>}
          <h4>{field(plan.nome)}</h4><p>{field(plan.descricao)}</p>
          <strong>{Number(plan.valor || 0).toLocaleString("pt-BR", {style:"currency",currency:"BRL"})} {({MENSAL:"/mês",TRIMESTRAL:"/trimestre",ANUAL:"/ano"} as Record<string,string>)[field(plan.periodo)] || field(plan.periodo)}</strong>
          {Array.isArray(plan.beneficios) && <ul>{plan.beneficios.map((item, i) => <li key={i}>{field(item)}</li>)}</ul>}
          <span className="ah-preview-cta">Matricule-se</span>
        </article>)}
      </div>
    </section>}
    {(!only || only === "galeria") && <section>
      <small>GALERIA</small><h3>CONHEÇA O ESPAÇO</h3>
      {!photos.length && !records(content.galeria).length && <>
        <p>Fotos padrão do site (aparecem na Home enquanto a galeria estiver vazia).</p>
        <div className="ah-preview-gallery">{DEFAULT_GALLERY.map(([src, legenda]) => <figure key={src}><img className="ah-image" src={src} alt={legenda} /><figcaption>{legenda}</figcaption></figure>)}</div>
      </>}
      {!photos.length && records(content.galeria).length > 0 && <p>Nenhuma foto visível.</p>}
      <div className="ah-preview-gallery">
        {photos.map((photo, index) => <figure key={field(photo.id) || index}>
          <Image value={photo.imagem} alt={field(photo.legenda) || 'Foto da academia'} />
          <figcaption>{field(photo.legenda)}</figcaption>
        </figure>)}
      </div>
    </section>}
    {(!only || only === 'contato') && (only || Object.keys(contato).length > 0) && <section>
      <small>CONTATO</small><h3>Fale com a gente</h3>
      <div className="ah-preview-detail"><small>WHATSAPP</small><p>{whatsapp
        ? <a href={whatsapp.href} target="_blank" rel="noreferrer">{field(contato.whatsapp) || 'WhatsApp'}</a>
        : field(contato.whatsapp) || "Não informado"}</p><span className="ah-preview-cta">Abrir WhatsApp</span></div>
      <div className="ah-preview-detail"><small>INSTAGRAM</small><p>{instagram
        ? <a href={instagram.href} target="_blank" rel="noreferrer">{field(contato.instagram) || 'Instagram'}</a>
        : field(contato.instagram) || "Não informado"}</p><span className="ah-preview-cta">Abrir Instagram</span></div>
      <div className="ah-preview-detail"><small>ENDEREÇO</small><p>{field(contato.endereco) || "Não informado"}</p><span className="ah-preview-cta">Abrir Google Maps</span></div><p>{field(contato.outros)}</p>
    </section>}
  </div>;
}
