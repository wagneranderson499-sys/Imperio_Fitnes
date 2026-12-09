import { useEffect, useRef, useState } from 'react';
import { Card, Modal } from './components/Controls';
import { HomePreview } from './components/HomePreview';
import { PortalPanel, portalSectionIds, portalSections } from './components/PortalPanel';
import type { PortalSection } from './components/PortalPanel';
import { useAdminHome } from './hooks/useAdminHome';
import { About, Banner, Contact } from './sections/ContentEditors';
import { Gallery, Plans } from './sections/Lists';
import { Dashboard, Identity } from './sections/Overview';
import { createDemoService, spring } from './services/adminHomeService';
import { sectionIds, sections } from './types';
import type { Content, Section } from './types';
import './admin-home.css';
import { toast } from '../../shared/toast.js';

type Confirmation = { title: string; message: string; action: () => void };
type Area = 'home' | 'portal';
type Route = { area: 'home'; section: Section } | { area: 'portal'; section: PortalSection };

const PORTAL_PREFIX = 'portal-';

/** Lê a área e a seção a partir do endereço: #banner (Home) ou #portal-treinos (Portal). */
function currentRoute(): Route {
  const hash = window.location.hash.slice(1);
  if (hash.startsWith(PORTAL_PREFIX)) {
    const id = hash.slice(PORTAL_PREFIX.length);
    return { area: 'portal', section: portalSectionIds.find(p => p === id) ?? 'visao' };
  }
  const home = sectionIds.find(id => id === hash);
  if (home) return { area: 'home', section: home };
  if (/portal/.test(window.location.pathname)) return { area: 'portal', section: 'visao' };
  return { area: 'home', section: 'inicio' };
}

export default function AdminHomePage({ demo = false }: { demo?: boolean }) {
  const [service] = useState(() => demo ? createDemoService() : spring);
  const model = useAdminHome(service, demo);
  // Avisos no canto da tela para salvar, publicar, restaurar e erros (o texto no rodapé nem sempre está à vista).
  useEffect(() => { if (model.feedback) toast(model.feedback, 'ok'); }, [model.feedback]);
  useEffect(() => { if (model.error) toast(model.error, 'erro', 9000); }, [model.error]);
  const [initial] = useState(currentRoute);
  const [area, setArea] = useState<Area>(initial.area);
  const [section, setSection] = useState<Section>(initial.area === 'home' ? initial.section : 'inicio');
  const [portalSection, setPortalSection] = useState<PortalSection>(initial.area === 'portal' ? initial.section : 'visao');
  const [open, setOpen] = useState<Record<Area, boolean>>({ home: initial.area === 'home', portal: initial.area === 'portal' });
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  // Celular: o menu lateral abre por cima da página; a página atrás não rola, Esc fecha
  // e o foco vai para o X ao abrir e volta para o botão do menu ao fechar.
  useEffect(() => {
    if (!menu) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    menuClose.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
      if (menuButton.current && getComputedStyle(menuButton.current).display !== 'none') menuButton.current.focus();
    };
  }, [menu]);
  const [preview, setPreview] = useState<Content | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    function readHash() {
      const route = currentRoute();
      setArea(route.area);
      // Só o grupo da área aberta fica expandido, para o menu não empurrar as seções para fora da tela.
      setOpen({ home: route.area === 'home', portal: route.area === 'portal' });
      if (route.area === 'home') setSection(route.section);
      else setPortalSection(route.section);
    }
    window.addEventListener('hashchange', readHash);
    window.addEventListener('popstate', readHash);
    return () => {
      window.removeEventListener('hashchange', readHash);
      window.removeEventListener('popstate', readHash);
    };
  }, []);

  useEffect(() => {
    if (moveFocus.current) {
      heading.current?.focus();
      moveFocus.current = false;
    }
  }, [section]);

  const confirm = (title: string, message: string, action: () => void) => setConfirmation({ title, message, action });
  const navigate = (id: Section) => {
    moveFocus.current = id !== section || area !== 'home';
    window.history.pushState(null, '', '#' + id);
    setArea('home');
    setSection(id);
    setMenu(false);
    if (id === section && area === 'home') heading.current?.focus();
  };
  // O script do Portal escuta "hashchange", então a troca de seção passa pelo hash.
  const navigatePortal = (id: PortalSection) => {
    setMenu(false);
    const hash = '#' + PORTAL_PREFIX + id;
    if (window.location.hash === hash) { setArea('portal'); return; }
    window.location.hash = hash;
  };
  // Abrir um grupo fecha o outro.
  const toggleGroup = (group: Area) => setOpen(current => ({ home: group === 'home' ? !current.home : false, portal: group === 'portal' ? !current.portal : false }));

  const { content, draft, published, dirty, busy } = model;
  const status = dirty ? 'Alterações não salvas' : draft.id ? 'Rascunho salvo' :
    published.id ? (demo ? 'Publicado na simulação' : 'Conteúdo publicado') : 'Nenhuma versão publicada';
  const editor = { content, update: model.update, upload: model.upload, confirm };
  const panels = {
    inicio: <Dashboard content={content} status={status} navigate={navigate} plansOnHome={model.catalog.length} />,
    banner: <Banner {...editor} />,
    apresentacao: <About {...editor} />,
    planos: <Plans {...editor} catalog={model.catalog} />,
    galeria: <Gallery {...editor} />,
    contato: <Contact {...editor} />,
    identidade: <Identity {...editor} />,
    publicacao: <>
      <Card title="Histórico de versões">
        <p className="ah-muted">Cada publicação da Home fica guardada aqui. Se algo saiu errado, abra uma versão anterior, restaure no rascunho e publique de novo.</p>
        <button type="button" onClick={model.loadHistory}>Ver versões publicadas</button>
        {model.history.filter(version => version.publicadaEm).map(version => <div className="ah-row ah-list-row" key={version.id}>
          <span>Versão {version.numeroVersao} · {version.status === 'PUBLICADA' ? 'Publicada' : 'Arquivada'}</span>
          <div className="ah-actions">
            <button type="button" onClick={() => model.viewVersion(version.id, setPreview)}>Visualizar versão</button>
            <button type="button" onClick={() => confirm('Restaurar no rascunho?',
              'O conteúdo atual do rascunho e as alterações locais serão substituídos. A publicação atual será preservada.',
              () => model.restore(version.id))}>Restaurar no rascunho</button>
          </div>
        </div>)}
      </Card>
    </>,
  };

  useEffect(() => { if (model.phase === 'login') window.location.replace('/login.html?modo=login'); }, [model.phase]);
  if (model.phase !== 'ready') return <div className="admin-home ah-entry">
    <main className="ah-entry-main">
      <Brand />
      <h1>Painel administrativo</h1>
      {model.error && <p className="ah-alert" role="alert">{model.error}</p>}
      {model.phase === 'load' && <p role="status">Carregando o painel…</p>}
      {model.phase === 'error' && <button className="ah-primary" type="button" onClick={() => void model.load()}>Tentar novamente</button>}
      {model.phase === 'login' && <p><a href="/login.html?modo=login">Entrar na conta</a></p>}

    </main>
  </div>;

  return <div className="admin-home">
    {demo && <div className="ah-demo">Demonstração local · dados temporários, sem conexão com a API</div>}
    <div className="ah-layout">
      <aside className="ah-sidebar">
        <button ref={menuButton} className="ah-menu-toggle" type="button" aria-expanded={menu} aria-controls="ah-navigation"
          aria-label="Abrir menu" title="Abrir menu" onClick={() => setMenu(true)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <Brand />
        {menu && <div className="ah-backdrop" aria-hidden="true" onClick={() => setMenu(false)} />}
        <div className={menu ? 'ah-menu ah-menu-open' : 'ah-menu'} id="ah-navigation">
          <div className="ah-menu-head">
            <Brand />
            <button ref={menuClose} className="ah-menu-close" type="button" aria-label="Fechar menu" title="Fechar menu" onClick={() => setMenu(false)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <div className="ah-area-label">ÁREAS DO ADMIN</div>
          <div className="ah-group">
            <button type="button" className={'ah-group-toggle' + (area === 'home' ? ' ah-group-current' : '')}
              aria-expanded={open.home} aria-controls="ah-nav-home" onClick={() => toggleGroup('home')}>
              <span>Administrar a Home</span><span className="ah-chevron" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span>
            </button>
            {open.home && <nav id="ah-nav-home" aria-label="Administrar a Home">
              {sectionIds.map(id => <a href={'#' + id} key={id} aria-current={area === 'home' && section === id ? 'page' : undefined}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  navigate(id);
                }}>{sections[id]}</a>)}
            </nav>}
          </div>
          <div className="ah-group">
            <button type="button" className={'ah-group-toggle' + (area === 'portal' ? ' ah-group-current' : '')}
              aria-expanded={open.portal} aria-controls="ah-nav-portal" onClick={() => toggleGroup('portal')}>
              <span>Administrar o Portal</span><span className="ah-chevron" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span>
            </button>
            {open.portal && <nav id="ah-nav-portal" aria-label="Administrar o Portal">
              {portalSectionIds.map(id => <a href={'#' + PORTAL_PREFIX + id} key={id}
                aria-current={area === 'portal' && portalSection === id ? 'page' : undefined}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  navigatePortal(id);
                }}>{portalSections[id]}</a>)}
            </nav>}
          </div>
          <div className="ah-sidebar-footer">
            <a href="/" target="_blank" rel="noopener noreferrer">Visualizar Home pública</a>
            {!demo && <button type="button" disabled={busy} onClick={() => {
              if (dirty) confirm('Sair da sessão?', 'As alterações não salvas serão descartadas.', model.logout);
              else model.logout();
            }}>Sair</button>}
          </div>
        </div>
      </aside>
      <main className="ah-main" aria-busy={busy}>
        <div className="ah-home-area" style={area === 'home' ? undefined : { display: 'none' }}>
        <header className="ah-header">
          <div><small>ADMIN DA HOME</small><h1 ref={heading} tabIndex={-1}>{sections[section]}</h1></div>
          <span className="ah-status" role="status">{status}</span>
        </header>
        <div className="ah-workflow ah-actions">
          <button type="button" disabled={busy} onClick={model.save}>Salvar rascunho</button>
          <button type="button" disabled={busy} onClick={() => {
            if (dirty || !draft.id) setPreview(content);
            else model.previewSaved(setPreview);
          }}>Ver prévia</button>
          <button className="ah-primary" type="button" disabled={busy || dirty || !draft.id} onClick={() => confirm(
            demo ? 'Simular publicação?' : 'Publicar na Home?',
            demo ? 'A versão ficará disponível apenas nesta demonstração.' : 'A versão salva substituirá o conteúdo da Home pública.',
            model.publish,
          )}>{demo ? 'Simular publicação' : 'Publicar alterações'}</button>
        </div>
        {busy && <p role="status" className="ah-muted">Processando…</p>}
        {!busy && (dirty || !draft.id) && <p className="ah-muted ah-publish-hint">{dirty
          ? 'Salve o rascunho para poder publicar.'
          : 'Nada novo para publicar. Edite algo e salve o rascunho.'}</p>}
        {model.error && <div className="ah-alert">
          <p role="alert">{model.error}</p>
          {!demo && <button type="button" disabled={busy} onClick={() => {
            if (dirty) confirm('Recarregar dados?', 'As alterações não salvas serão descartadas.', () => void model.load());
            else void model.load();
          }}>Recarregar dados</button>}
        </div>}
        <fieldset className="ah-editor" disabled={busy} aria-label={sections[section]}>{panels[section]}</fieldset>
        </div>
        <PortalPanel active={area === 'portal'} />
      </main>
    </div>
    {preview && <Modal title="Prévia da Home" close={() => setPreview(null)}>
      <Card title={preview === content && dirty ? 'Edição atual · alterações não salvas' : 'Conteúdo da versão'}>
        <HomePreview content={preview} />
      </Card>
    </Modal>}
    {confirmation && <Modal title={confirmation.title} close={() => setConfirmation(null)}>
      <p>{confirmation.message}</p>
      <div className="ah-actions">
        <button type="button" onClick={() => setConfirmation(null)}>Cancelar</button>
        <button className="ah-primary" type="button" disabled={busy} onClick={() => {
          setConfirmation(null);
          confirmation.action();
        }}>Confirmar</button>
      </div>
    </Modal>}
  </div>;
}

function Brand() {
  return <div className="ah-brand">
    <img src="/logo.jpeg" alt="" width="52" height="52" />
    <div><strong>IMPÉRIO <span>FITNESS</span></strong><small>Painel administrativo</small></div>
  </div>;
}
