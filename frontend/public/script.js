// Dados padrão e endereços usados pela Home.
const CADASTRO_URL = 'cadastro.html';

const DEFAULT = {
  banner: {
    title: 'TREINE NO SEU RITMO. CONQUISTE SEU IMPÉRIO.',
    description: 'Estrutura, orientação e um ambiente feito para você evoluir todos os dias.',
    button: 'Matricule-se agora',
    target: '#planos',
    active: true,
    image: ''
  },
  about: {
    title: 'SOBRE A IMPÉRIO ACADEMIA',
    description: 'Um espaço pensado para quem leva o treino a sério e também para quem está começando. Aqui você encontra acolhimento, orientação e estrutura para alcançar seus objetivos.',
    image: '',
    features: [
      { title: 'Equipamentos', description: 'Aparelhos e áreas para todos os tipos de treino.', active: true },
      { title: 'Profissionais', description: 'Equipe pronta para orientar o seu treino.', active: true },
      { title: 'Ambiente', description: 'Espaço organizado e confortável para treinar.', active: true }
    ]
  },
  plans: [
    { id: 1, name: 'PLANO MENSAL FULL', description: 'Acesso livre e completo.', price: '99,99', period: '/mês', benefits: ['Acesso ilimitado todos os dias', 'Horário livre: 6h às 22h', 'Aulas coletivas inclusas', 'Suporte da nossa equipe'], active: true, featured: false, link: '' },
    { id: 2, name: 'PLANO MENSAL FLEX', description: 'Flexibilidade para sua semana! Perfeito para começar e não parar mais.', price: '84,99', period: '/mês', benefits: ['Acesso até 3x por semana', 'Ideal para quem tem agenda cheia', 'Treino com foco e qualidade', 'Mais economia'], active: true, featured: false, link: '' }
  ],
  gallery: [
    { id: 1, caption: 'Fachada da Império Fitness Academia', visible: true, image: 'img/fachada-academia.jpeg' },
    { id: 2, caption: 'Salão amplo de musculação', visible: true, image: 'img/sala-musculacao.jpeg' },
    { id: 3, caption: 'Área de treino com equipamentos', visible: true, image: 'img/area-de-treino.jpeg' },
    { id: 4, caption: 'Equipamentos de musculação', visible: true, image: 'img/equipamentos.jpeg' },
    { id: 5, caption: 'Pesos livres e cuidado com a limpeza', visible: true, image: 'img/pesos-livres.jpeg' },
    { id: 6, caption: 'Ambiente de treino iluminado', visible: true, image: 'img/academia-iluminada.jpeg' }
  ],
  contact: {
    whatsapp: 'Império Fitness',
    waLink: 'https://wa.me/559185855804',
    instagram: '@imperiofitnesssco',
    igLink: 'https://www.instagram.com/imperiofitnesssco?jplx=MTg3MnVwZ2VvaDZmaA==',
    address: 'Tv. Quintino Bocaiúva, 12 - São Caetano de Odivelas, PA, 68775-000',
    mapLink: 'https://maps.app.goo.gl/HNThNczuSnzB9wvB7?g_st=iw',
    mapEmbedUrl: 'https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s-0.7491914,-48.0204913!6i17',
    hours: 'Seg a sex · 06h às 22h\nSáb · 08h às 14h',
    other: ''
  }
};

// O conteúdo publicado não guarda link de mapa. Enquanto o endereço for o oficial,
// mantém o mapa com a localização exata da academia; se o admin mudar o endereço,
// o mapa passa a ser montado a partir do novo endereço.
function officialMap(address) {
  const norm = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const official = norm(address).includes('quintinobocaiuva') && norm(address).includes('saocaetano');
  return official ? { mapLink: DEFAULT.contact.mapLink, mapEmbedUrl: DEFAULT.contact.mapEmbedUrl } : {};
}

// Retorna uma cópia para evitar alterar os dados padrão.
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// Escapa valores antes de inseri-los em HTML.
function safe(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

// Mantém apenas endereços web seguros vindos dos dados.
function safeUrl(value) {
  try {
    const raw = String(value ?? '');
    if (/^\/api\/public\/midias\/[0-9a-f-]{36}$/i.test(raw)) return location.origin + raw;
    const url = new URL(raw);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch (error) {
    return '';
  }
}

// Permite imagens locais da pasta img/ e URLs web seguras.
function safeImageUrl(value) {
  const imagePath = String(value ?? '');
  if (/^img\/[a-zA-Z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(imagePath)) return imagePath;
  return safeUrl(imagePath);
}

// Converte o link antigo do Google Maps para a URL direta de incorporação.
function getMapEmbedUrl(value, address) {
  const mapUrl = safeUrl(value);
  if (mapUrl) {
    const url = new URL(mapUrl);
    const coordinates = url.searchParams.get('q') || '';
    const isLegacyEmbed = ['maps.google.com', 'www.google.com'].includes(url.hostname)
      && url.pathname === '/maps'
      && url.searchParams.get('output') === 'embed'
      && /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(coordinates);

    if (isLegacyEmbed) {
      const zoomValue = url.searchParams.get('z') || '17';
      const zoom = /^\d{1,2}$/.test(zoomValue) ? zoomValue : '17';
      return `https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s${coordinates}!6i${zoom}`;
    }

    return mapUrl;
  }

  return address ? `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed` : '';
}

let data = {...clone(DEFAULT), plans: []};
const $ = selector => document.querySelector(selector);
const CONTACT_ICONS = {
  whatsapp: '<svg class="contact-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5a8.4 8.4 0 0 1-12.4 7.4L4 20l1.2-3.5A8.4 8.4 0 1 1 20 11.5Z"></path><path d="M9 8.5c.3 2.5 2 4.2 4.5 5l1-1 2 1c-.2 1.4-1.1 2.1-2.5 2-3.8-.4-6.7-3.4-7-7.1C7 7 7.8 6 9.2 6l.9 2Z"></path></svg>',
  instagram: '<svg class="contact-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.5" cy="6.8" r=".8"></circle></svg>',
  location: '<svg class="contact-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"></path><circle cx="12" cy="10" r="2.5"></circle></svg>'
};

// Mostra avisos curtos sem inserir conteúdo HTML vindo dos dados.
function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('toast-visible');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => element.classList.remove('toast-visible'), 3600);
}

// Abre um endereço apenas quando ele usa HTTP ou HTTPS.
function openDataLink(value) {
  const url = safeUrl(value);
  if (url) {
    window.open(url, '_blank', 'noopener');
  } else {
    toast('Link de demonstração ainda não configurado no painel.');
  }
}

// Atualiza os textos e o fundo do banner.
function renderBanner() {
  const banner = data.banner;
  $('.hero').hidden = !banner.active;
  $('#heroTitle').textContent = banner.title;
  $('#heroDesc').textContent = banner.description;
  $('#heroButton').textContent = banner.button;
  $('#heroButton').href = /^#[\w-]+$/.test(banner.target) ? banner.target : /^\/cadastro-login\.html(?:\?plano=[0-9a-f-]{36})?$/i.test(banner.target) ? banner.target : /^\?plano=[0-9a-f-]{36}$/i.test(banner.target) ? '/cadastro.html'+banner.target : '#planos';

  const imageUrl = safeImageUrl(banner.image);
  $('.hero').style.backgroundImage = '';
  if (imageUrl) {
    $('.hero').style.backgroundImage =
      `linear-gradient(90deg, #08090bf5, #08090b7c), url("${imageUrl}")`;
  }
}

// Renderiza os dados da academia e os recursos ativos.
function renderAcademy() {
  $('#aboutTitle').textContent = data.about.title;
  $('#aboutDesc').textContent = data.about.description;
  $('#aboutImage').src = safeImageUrl(data.about.image) || '/img/hero.jpg';

  $('#features').innerHTML = data.about.features
    .filter(feature => feature.active)
    .map((feature, index) => `
      <div class="feature">
        <b>${String(index + 1).padStart(2, '0')}</b>
        <div>
          <strong>${safe(feature.title)}</strong>
          <p>${safe(feature.description)}</p>
        </div>
      </div>
    `).join('');
}

// Cria os cards e os links de matrícula dos planos ativos.
function renderPlans() {
  const plans = data.plans.filter(plan => plan.active);
  $('#plans').innerHTML = plans.map(plan => {
    const planId = safe(encodeURIComponent(String(plan.id)));
    const benefits = plan.benefits.map(benefit => `<li>${safe(benefit)}</li>`).join('');
    return `
      <article class="plan ${plan.featured ? 'featured' : ''}">
        ${plan.featured ? '<span class="tag">DESTAQUE</span>' : ''}
        <h3>${safe(plan.name)}</h3>
        <p class="description">${safe(plan.description)}</p>
        <div class="price">R$ ${safe(plan.price)} <small>${safe(plan.period)}</small></div>
        <ul class="benefits">${benefits}</ul>
        <a class="btn btn-gold" href="${CADASTRO_URL}?plano=${planId}">Matricule-se</a>
      </article>
    `;
  }).join('') || '<p class="muted">Nenhum plano disponível no momento.</p>';
}

// Renderiza a galeria com imagens carregadas sob demanda.
function renderGallery() {
  const savedGallery = Array.isArray(data.gallery) ? data.gallery : [];
  // Sem fotos publicadas pelo admin, mostra as fotos oficiais que acompanham o site.
  const galleryItems = savedGallery.length ? savedGallery : DEFAULT.gallery;

  $('#gallery').innerHTML = galleryItems
    .filter(item => item.visible)
    .map(item => {
      const imageUrl = safeImageUrl(item.image);
      const image = imageUrl
        ? `<img src="${safe(imageUrl)}" alt="${safe(item.caption)}" loading="lazy">`
        : '<div class="gallery-placeholder" aria-hidden="true"></div>';
      return `<div class="gallery-item">${image}<span>${safe(item.caption)}</span></div>`;
    }).join('');
}

// Monta os contatos e só inclui mapas quando existe um endereço real.
const WHATSAPP_MSG = 'Olá! Vi o site da Império Fitness e quero conhecer a academia. Pode me passar mais informações sobre os planos e horários?';

function renderContact() {
  const contact = data.contact;
  const encodedAddress = encodeURIComponent(contact.address || '');
  const mapUrl = getMapEmbedUrl(contact.mapEmbedUrl, contact.address);
  const mapsLink = contact.mapLink || (contact.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`
    : '');
  const phone = (contact.whatsapp || '').replace(/\D/g, '');
  const whatsappBase = contact.waLink || (phone.length >= 10 ? `https://wa.me/${phone.length<=11?'55'+phone:phone}` : '');
  // Conversa já começa com uma mensagem pronta; a pessoa pode editar antes de enviar.
  const whatsappUrl = whatsappBase ? whatsappBase + '?text=' + encodeURIComponent(WHATSAPP_MSG) : '';
  const instagramName = (contact.instagram || '').replace(/^@/, '').replace(/[^a-zA-Z0-9._]/g, '');
  const instagramUrl = contact.igLink || (instagramName ? `https://www.instagram.com/${instagramName}/` : '');

  $('#aboutHours').textContent = contact.hours || 'Horários a confirmar';
  $('#contactDetails').innerHTML = `
    <div class="contact-stack">
      <div class="contact-card">
        <label>${CONTACT_ICONS.whatsapp}<span>WHATSAPP</span></label>
        <strong>${safe(contact.whatsapp || 'Não informado')}</strong>
        <button class="btn btn-gold" type="button" data-open-url="${safe(safeUrl(whatsappUrl))}">${CONTACT_ICONS.whatsapp}<span>Abrir WhatsApp</span></button>
      </div>
      <div class="contact-card">
        <label>${CONTACT_ICONS.instagram}<span>INSTAGRAM</span></label>
        <strong>${safe(contact.instagram || 'Não informado')}</strong>
        <button class="btn btn-ghost" type="button" data-open-url="${safe(safeUrl(instagramUrl))}">${CONTACT_ICONS.instagram}<span>Abrir Instagram</span></button>
      </div>
      <div class="contact-card">
        <label>${CONTACT_ICONS.location}<span>ENDEREÇO</span></label>
        <strong>${safe(contact.address || 'Consulte a localização pelo mapa')}</strong>
        <div class="mini-map">
          ${mapUrl
            ? `<iframe loading="eager" title="Mapa da Império Fitness Academia" referrerpolicy="no-referrer-when-downgrade" src="${safe(mapUrl)}"></iframe>`
            : `<span>${mapsLink ? 'Localização disponível pelo link do Google Maps' : 'Mapa disponível após configurar o endereço real'}</span>`}
        </div>
        <button class="btn btn-ghost" type="button" data-open-url="${safe(safeUrl(mapsLink))}">Abrir Google Maps</button>
      </div>
    </div>
  `;
  if(contact.other) $('#contactDetails').insertAdjacentHTML('beforeend', `<p class="muted">${safe(contact.other)}</p>`);
  $('#footerInfo').textContent = [contact.address, contact.whatsapp].filter(Boolean).join(' · ');
}

// Conecta os botões do carrossel sem usar onclick no HTML.
function setupPlanCarousel() {
  document.querySelectorAll('[data-scroll]').forEach(button => {
    button.addEventListener('click', () => {
      const plans = $('#plans');
      const plan = plans.querySelector('.plan');
      const cardWidth = plan ? plan.getBoundingClientRect().width : 280;
      const direction = Number(button.dataset.scroll);
      plans.scrollBy({ left: direction * (cardWidth + 17), behavior: 'smooth' });
    });
  });
}

// Abre o menu mobile e mantém seu estado acessível atualizado.
function setupMenu() {
  const menuButton = $('#menuBtn');
  const navigation = $('#nav');

  menuButton.addEventListener('click', () => {
    const isOpen = navigation.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  });

  navigation.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navigation.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Abrir menu');
    });
  });
}

// Anima os elementos quando entram na área visível da tela.
function setupEntranceAnimation() {
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .08 });

  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
}

// Liga a ação de abrir links aos botões de contato renderizados.
function setupContactActions() {
  $('#contactDetails').addEventListener('click', event => {
    const button = event.target.closest('[data-open-url]');
    if (button) openDataLink(button.dataset.openUrl);
  });
}

// Inicializa os dados e os comportamentos da Home pública.
function initHome() {
  renderBanner();
  renderAcademy();
  renderPlans();
  renderGallery();
  renderContact();
  if(!window.homeInitialized){setupPlanCarousel();setupMenu();setupContactActions();window.homeInitialized=true;}
  setupEntranceAnimation();
}

let homeLoading = false;
let homeReloadPending = false;
async function loadPublishedHome() {
  if(homeLoading){homeReloadPending=true;return;}
  homeLoading=true;
  const get=async path=>{const r=await fetch('/api'+path,{cache:'no-store'});if(!r.ok)throw Error('API indisponível');return r.json()};
  const media=id=>id?'/api/public/midias/'+id:'';
  const benefits=v=>{try{return Array.isArray(v)?v:JSON.parse(v||'[]')}catch{return []}};
  const period=v=>({MENSAL:'/mês',TRIMESTRAL:'/trimestre',ANUAL:'/ano'}[v]||'');
  const price=v=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  try {
    const h=await get('/public/home');
    if(h.conteudo && h.publicada!==false){
      const c=h.conteudo,b=c.banner,a=c.apresentacao,k=c.contato;
      const catalog=[];for(let page=0;;page++){const p=await get('/public/planos?size=100&page='+page);catalog.push(...p.items);if(!p.items.length||catalog.length>=p.total)break;}
      // Todo plano ativo e público aparece; a seleção da Home só define a ordem e o destaque.
      const live=new Map(catalog.map(p=>[p.id,p]));
      data={banner:{title:b.titulo,description:b.descricao,button:b.textoBotao,target:b.destinoBotao,active:b.ativo,image:media(b.imagemId)},about:{title:a.titulo,description:a.descricao,image:media(a.imagemId),features:a.diferenciais.map(x=>({title:x.titulo,description:x.descricao,active:x.ativo}))},plans:[...c.planos.filter(p=>live.has(p.planoId)),...catalog.filter(x=>!c.planos.some(p=>p.planoId===x.id)).map(x=>({planoId:x.id,destaque:false}))].map(p=>{const x=live.get(p.planoId);return {id:x.id,name:x.nome,description:x.descricao,price:price(x.precoAtual),period:period(x.periodicidade),benefits:benefits(x.beneficiosJson),active:true,featured:p.destaque}}),gallery:c.galeria.map(x=>({caption:x.legenda,visible:x.ativo,image:media(x.arquivoId)})),contact:{whatsapp:k.whatsapp,waLink:k.waLink,instagram:k.instagram,igLink:k.igLink,address:k.endereco,hours:k.horarios,other:k.outros,...officialMap(k.endereco)}};
      for(const [key,value] of Object.entries(c.identidade||{}))if(['bg','panel','panel2','gold','gold2','text','muted','border'].includes(key)&&/^#[0-9a-f]{6}$/i.test(value))document.documentElement.style.setProperty('--'+key,value);
    }else{
      for(const key of ['bg','panel','panel2','gold','gold2','text','muted','border'])document.documentElement.style.removeProperty('--'+key);
      data={...clone(DEFAULT),plans:[]};
      for(let page=0;page<10000;page++){const p=await get('/public/planos?size=100&page='+page);data.plans.push(...p.items.map(x=>({id:x.id,name:x.nome,description:x.descricao,price:price(x.precoAtual),period:period(x.periodicidade),benefits:benefits(x.beneficiosJson),active:true})));if(!p.items.length||data.plans.length>=p.total)break;}
    }
    // Planos carregados: o aviso debaixo deles some (só aparece enquanto carrega ou se der erro).
    const notice=document.querySelector('.notice-plans');notice.textContent='';notice.style.display='none';
  }catch(e){data.plans=[];const notice=document.querySelector('.notice-plans');notice.style.display='';notice.textContent='Não foi possível consultar os planos agora.';}
  try { initHome(); } finally { homeLoading=false; if(homeReloadPending){homeReloadPending=false;loadPublishedHome();} }
}
window.addEventListener('storage',e=>{if(e.key==='imperio-home-publicada')loadPublishedHome()});
loadPublishedHome();
window.addEventListener('pageshow',e=>{if(e.persisted)loadPublishedHome()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')loadPublishedHome()});
