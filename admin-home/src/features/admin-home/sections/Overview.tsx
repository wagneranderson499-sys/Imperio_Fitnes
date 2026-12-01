import { Card } from '../components/Controls';
import { HomePreview, themeValue } from '../components/HomePreview';
import { palette, records, sectionIds, sections } from '../types';
import type { Content, Section, Version } from '../types';
import { patchSection } from './ContentEditors';
import type { EditorProps } from './ContentEditors';

export function Dashboard({ content, status, navigate }: { content: Content; status: string; navigate: (section: Section) => void }) {
  const plans = records(content.planos);
  const photos = records(content.galeria);
  return <>
    <section className="ah-card ah-welcome">
      <h2>Bem-vindo ao painel</h2>
      <p>Edite o conteúdo da Home, confira a prévia e publique quando estiver pronto.</p>
      <div className="ah-stats">
        <div><small>Planos ativos</small><strong>{plans.filter(plan => plan.ativo === true).length} de {plans.length}</strong></div>
        <div><small>Fotos visíveis</small><strong>{photos.filter(photo => photo.visivel !== false).length} de {photos.length}</strong></div>
        <div><small>Banner</small><strong>{content.banner?.ativo === true ? 'Ativo' : 'Inativo'}</strong></div>
      </div>
    </section>
    <Card title="Áreas de gerenciamento">
      <div className="ah-shortcuts ah-management">{sectionIds.filter(id => id !== 'inicio').map(id =>
        <button key={id} type="button" onClick={() => navigate(id)}><span>{sections[id]}</span><span aria-hidden="true">→</span></button>
      )}</div>
      <p className="ah-muted">{status}</p>
    </Card>
  </>;
}

export function Identity({ content, update, confirm }: EditorProps) {
  const keys = Object.keys(palette) as (keyof typeof palette)[];
  const colors = content.config_visual;
  return <div className="ah-grid">
    <Card title="Cores do site">
      <div className="ah-colors">
        {keys.map(key => <label className="ah-color" key={key}>
          <input type="color" value={themeValue(colors, key)} onChange={event =>
            patchSection(update, 'config_visual', { [key]: event.target.value })} />
          <span>{palette[key][0]}<small>{themeValue(colors, key).toUpperCase()}</small></span>
        </label>)}
      </div>
      <button type="button" onClick={() => confirm('Restaurar cores originais?',
        'As oito cores da edição atual voltarão aos valores de referência.', () => {
          patchSection(update, 'config_visual', Object.fromEntries(keys.map(key => [key, palette[key][1]])));
        })}>Restaurar cores originais</button>
    </Card>
    <Card title="Identidade visual">
      <img className="ah-logo-sample" src="/logo.jpeg" alt="Logotipo da Império Academia" />
      <HomePreview content={{ config_visual: colors, banner: {
        ativo: true, titulo: 'Treine no seu ritmo.', descricao: 'Conquiste seu Império.', texto_botao: 'Conheça nossos planos',
      } }} only="banner" />
    </Card>
  </div>;
}

export function Publication({ draft, published, content, status, demo }: {
  draft: Version; published: Version; content: Content; status: string; demo: boolean;
}) {
  return <div className="ah-grid">
    <Card title="Resumo de publicação">
      <p className="ah-status">{status}</p>
      <p>{draft.id ? 'Existe um rascunho salvo.' : 'Nenhum rascunho separado da versão publicada.'}</p>
      <ul>
        <li>{records(content.planos).length} planos cadastrados</li>
        <li>{records(content.galeria).length} fotos</li>
        <li>{records(content.apresentacao?.diferenciais).length} diferenciais</li>
      </ul>
      <p className="ah-muted">Use as ações do cabeçalho para salvar, conferir a prévia e publicar.</p>
    </Card>
    <Card title={demo ? 'Versão publicada na simulação' : 'Versão publicada'}>
      {published.id ? <HomePreview content={published.conteudo} /> : <p className="ah-muted">Nenhuma versão publicada.</p>}
      {!demo && published.id && <p><a href="/" target="_blank" rel="noreferrer">Abrir Home em outra aba ↗</a></p>}
    </Card>
  </div>;
}
