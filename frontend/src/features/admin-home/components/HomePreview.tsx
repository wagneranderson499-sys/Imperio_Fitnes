import type { CSSProperties } from 'react';
import { field, imageUrl, orderedRecords, palette, records, webUrl } from '../types';
import type { Content, Fields } from '../types';
import { Image } from './Controls';

export function themeValue(theme: Fields | undefined, key: keyof typeof palette) {
  const value = field(theme?.[key]);
  return /^#[\da-f]{6}$/i.test(value) ? value : palette[key][1];
}

export function HomePreview({ content, only }: { content: Content; only?: 'banner' | 'apresentacao' | 'contato' }) {
  const { banner = {}, apresentacao = {}, contato = {}, config_visual } = content;
  const style = Object.fromEntries(Object.keys(palette).map(key => [
    '--preview-' + key, themeValue(config_visual, key as keyof typeof palette),
  ])) as CSSProperties;
  const hasContent = only || Object.keys(content).length > 0;
  const plans = only ? [] : orderedRecords(content.planos).filter(plan => plan.ativo === true);
  const photos = only ? [] : orderedRecords(content.galeria).filter(photo => photo.visivel !== false);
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
          {Boolean(banner.texto_botao) && <span className="ah-preview-cta">{field(banner.texto_botao)} →</span>}
        </div>
      </section>
    </>}
    {(!only || only === 'apresentacao') && (only || Object.keys(apresentacao).length > 0) && <section>
      {imageUrl(apresentacao.imagem) && <Image value={apresentacao.imagem} alt="Imagem institucional" />}
      <small>A ACADEMIA</small>
      <h3>{field(apresentacao.titulo)}</h3><p>{field(apresentacao.descricao)}</p>
      {records(apresentacao.diferenciais).filter(item => item.ativo !== false).map((item, index) => (
        <div className="ah-preview-detail" key={field(item.id) || index}><strong>{field(item.titulo)}</strong><p>{field(item.descricao)}</p></div>
      ))}
      {Boolean(contato.horarios) && <p><strong>Horários de funcionamento</strong><br />{field(contato.horarios)}</p>}
    </section>}
    {plans.length > 0 && <section>
      <h3>Planos</h3>
      <div className="ah-shortcuts">
        {plans.map((plan, index) => <article className="ah-preview-detail" key={field(plan.id) || index}>
          {plan.destaque === true && <small>Destaque</small>}
          <h4>{field(plan.nome)}</h4><p>{field(plan.descricao)}</p>
          <strong>R$ {field(plan.valor)} {field(plan.periodo)}</strong>
          {Array.isArray(plan.beneficios) && <ul>{plan.beneficios.map((item, i) => <li key={i}>{field(item)}</li>)}</ul>}
          {plan.botao_ativo === true && <span className="ah-preview-cta">Matricule-se</span>}
        </article>)}
      </div>
    </section>}
    {photos.length > 0 && <section>
      <h3>Galeria de fotos</h3>
      <div className="ah-shortcuts">
        {photos.map((photo, index) => <figure key={field(photo.id) || index}>
          <Image value={photo.imagem} alt={field(photo.legenda) || 'Foto da academia'} />
          <figcaption>{field(photo.legenda)}</figcaption>
        </figure>)}
      </div>
    </section>}
    {(!only || only === 'contato') && (only || Object.keys(contato).length > 0) && <section>
      <small>CONTATO</small><h3>Fale com a gente</h3>
      <p>{whatsapp
        ? <a href={whatsapp.href} target="_blank" rel="noreferrer">{field(contato.whatsapp) || 'WhatsApp'}</a>
        : field(contato.whatsapp)}</p>
      <p>{instagram
        ? <a href={instagram.href} target="_blank" rel="noreferrer">{field(contato.instagram) || 'Instagram'}</a>
        : field(contato.instagram)}</p>
      <p>{field(contato.endereco)}</p><p>{field(contato.outros)}</p>
    </section>}
  </div>;
}
