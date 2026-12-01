import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseEnv } from 'node:util';
import pg from 'pg';

const base = 'http://localhost:5174';
const config = parseEnv(await readFile('.env.admin-home-spring', 'utf8'));
const dbUrl = new URL(config.SPRING_E2E_DB_URL);
assert.ok(dbUrl.protocol === 'postgresql:' && dbUrl.hostname === '127.0.0.1' &&
  dbUrl.port === '55433' && dbUrl.pathname === '/imperio_admin_home_spring_e2e' && !dbUrl.search && !dbUrl.hash,
'E2E exige o banco Spring isolado.');
const email = config.SPRING_E2E_EMAIL;
const senha = config.SPRING_E2E_PASSWORD;
assert.ok(email === 'spring-admin-e2e@example.test' && senha?.length >= 12, 'Conta local de teste ausente.');

class Client {
  cookie = '';
  async request(route, status, { method = 'GET', body, csrf } = {}) {
    const headers = new Headers();
    if (this.cookie) headers.set('Cookie', this.cookie);
    if (csrf) headers.set(csrf.headerName, csrf.token);
    if (body && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');
    const response = await fetch(base + route, { method, headers, body: body instanceof FormData ? body : JSON.stringify(body) });
    assert.equal(response.status, status, method + ' ' + route);
    for (const value of response.headers.getSetCookie()) {
      if (value.startsWith('FITNESS_SESSION=')) {
        assert.ok(/HttpOnly/i.test(value) && /SameSite=Lax/i.test(value), 'Atributos da sessão ausentes.');
        this.cookie = value.split(';')[0];
      }
    }
    return response;
  }
  async csrf() { return (await this.request('/api/auth/csrf', 200)).json(); }
  async mutation(route, status, method, body) {
    return this.request(route, status, { method, body, csrf: await this.csrf() });
  }
}

const home = '/api/admin/home';
const publicHome = '/api/public/home';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4v4rh/yoGEP6/igEAMoYGpcyuxsQAAAAASUVORK5CYII=', 'base64');
const webp = Buffer.from('UklGRj4AAABXRUJQVlA4IDIAAADwAQCdASoCAAIAAUAmJaACdLoB+AAEgwAA/vDNo/+K3/Fb/it//Fb//SbPE2eJs+OYAA==', 'base64');

function media(bytes, mime, extension) {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mime }), 'fixture.' + extension);
  form.append('alt', 'Imagem de teste');
  return form;
}

test('Spring Boot, Vite e PostgreSQL isolado', async t => {
  const db = new pg.Pool({ connectionString: dbUrl.href });
  t.after(() => db.end());
  const { rows: [local] } = await db.query("SELECT current_database() AS db, id FROM fitness.usuario WHERE email=$1 AND papel='ADMIN'", [email]);
  assert.equal(local.db, 'imperio_admin_home_spring_e2e');
  const admin = new Client();
  const anon = new Client();
  let verified = false;

  await t.test('sessão JDBC, credenciais, CSRF e autorização', async () => {
    await anon.request(home + '/rascunho', 401);
    await admin.request('/api/auth/admin/login', 403, { method: 'POST', body: { email, senha } });
    await admin.mutation('/api/auth/admin/login', 401, 'POST', { email, senha: 'credencial-invalida' });
    const csrf = await admin.csrf();
    const priorCookie = admin.cookie;
    const identity = await (await admin.request('/api/auth/admin/login', 200, { method: 'POST', body: { email, senha }, csrf })).json();
    assert.equal(identity.papel, 'ADMIN');
    assert.ok(identity.id === local.id, 'A API deve usar o banco isolado.');
    assert.ok(priorCookie && priorCookie !== admin.cookie, 'O login deve rotacionar a sessão.');
    assert.equal((await (await admin.request('/api/auth/me', 200)).json()).id, local.id);
    await admin.request(home + '/rascunho', 403, { method: 'PUT', body: {} });
    const { rows: [sessions] } = await db.query('SELECT count(*)::int AS total FROM fitness.spring_session WHERE principal_name=$1', [local.id]);
    assert.ok(sessions.total > 0, 'Sessão administrativa deve estar no JDBC.');
    verified = true;
  });
  assert.ok(verified, 'A suíte exige confirmação da sessão no banco isolado antes de escrever.');

  let picture;
  await t.test('PNG e JPEG permitidos, WebP rejeitado, prévia protegida', async () => {
    picture = await (await admin.mutation('/api/admin/uploads', 201, 'POST', media(png, 'image/png', 'png'))).json();
    const jpeg = await readFile('public/logo.jpeg');
    const jpg = await (await admin.mutation('/api/admin/uploads', 201, 'POST', media(jpeg, 'image/jpeg', 'jpg'))).json();
    for (const [upload, type] of [[picture, 'image/png'], [jpg, 'image/jpeg']]) {
      const recovered = await admin.request(upload.previewUrl, 200);
      assert.equal(recovered.headers.get('content-type'), type);
      assert.ok((await recovered.arrayBuffer()).byteLength > 0);
      await anon.request(upload.previewUrl, 401);
      await anon.request(upload.url, 404);
    }
    await admin.mutation('/api/admin/uploads', 415, 'POST', media(webp, 'image/webp', 'webp'));
    await admin.mutation('/api/admin/uploads', 413, 'POST', media(Buffer.alloc(5 * 1024 * 1024 + 1), 'image/png', 'png'));
  });

  await t.test('catálogo, DTO editorial, revisão, prévia, publicação e restauração', async () => {
    const plan = await (await admin.mutation('/api/admin/planos', 201, 'POST', {
      nome: 'Plano E2E ' + Date.now(), descricao: 'Catálogo isolado de testes', precoAtual: 89.9, periodicidade: 'MENSAL',
      limiteAcessosSemana: 3, ativo: true, publico: true, beneficios: ['Estrutura'], revisao: 0,
    })).json();
    const catalog = await (await anon.request('/api/public/planos?size=100', 200)).json();
    assert.ok(catalog.items.some(item => item.id === plan.id));
    const before = await (await anon.request(publicHome, 200)).json();
    const check = await fetch(base + home + '/rascunho', { headers: { Cookie: admin.cookie } });
    assert.ok([200, 404].includes(check.status));
    const revisao = check.status === 404 ? 0 : (await check.json()).revisao;
    const conteudo = {
      banner: { titulo: 'Banner Spring E2E', descricao: 'Conteúdo isolado', textoBotao: 'Ver planos',
        destinoBotao: '#planos', imagemId: picture.id, ativo: true },
      apresentacao: { titulo: 'Academia E2E', descricao: 'Apresentação', imagemId: picture.id,
        diferenciais: [{ titulo: 'Estrutura', descricao: 'Diferencial de teste', ativo: true }] },
      contato: { whatsapp: '5591900000000', waLink: 'https://wa.me/5591900000000', instagram: '@academia',
        igLink: 'https://instagram.com/academia', endereco: 'Rua A', horarios: '06h às 22h', outros: '' },
      identidade: { bg: '#08090b', panel: '#151517', panel2: '#1d1d20', gold: '#ffc21a',
        gold2: '#f5d26b', text: '#f7f5ef', muted: '#a5a5aa', border: '#333337' },
      galeria: [{ arquivoId: picture.id, legenda: 'Foto de teste', ativo: true }],
      planos: [{ planoId: plan.id, destaque: true }],
    };
    const saved = await (await admin.mutation(home + '/rascunho', 200, 'PUT', { revisao, conteudo })).json();
    assert.deepEqual(await (await admin.request(home + '/rascunho', 200)).json(), saved);
    assert.deepEqual(await (await admin.request(home + '/previa', 200)).json(), saved);
    assert.deepEqual(await (await anon.request(publicHome, 200)).json(), before);
    assert.deepEqual(saved.conteudo.banner, conteudo.banner);
    assert.deepEqual(saved.conteudo.identidade, conteudo.identidade);
    assert.deepEqual(saved.conteudo.apresentacao, conteudo.apresentacao);
    assert.deepEqual(saved.conteudo.contato, conteudo.contato);
    assert.deepEqual(saved.conteudo.galeria, conteudo.galeria);
    assert.equal(saved.conteudo.planos[0].nomeExibicao, plan.nome);
    const newer = await (await admin.mutation(home + '/rascunho', 200, 'PUT', { revisao: saved.revisao, conteudo })).json();
    await admin.mutation(home + '/rascunho', 409, 'PUT', { revisao: saved.revisao, conteudo });
    await admin.mutation(home + '/publicar', 409, 'POST', { id: saved.id, revisao: saved.revisao });
    const live = await (await admin.mutation(home + '/publicar', 200, 'POST', { id: newer.id, revisao: newer.revisao })).json();
    assert.deepEqual(await (await anon.request(publicHome, 200)).json(), live);
    assert.equal((await anon.request(picture.url, 200)).headers.get('content-type'), 'image/png');
    assert.ok((await (await admin.request(home + '/versoes', 200)).json()).items.some(version => version.id === live.id));
    assert.deepEqual(await (await admin.request(home + '/versoes/' + live.id, 200)).json(), live);
    const restored = await (await admin.mutation(home + '/versoes/' + live.id + '/restaurar', 200, 'POST', { revisaoRascunho: 0 })).json();
    assert.notEqual(restored.id, live.id);
    assert.deepEqual(restored.conteudo, live.conteudo);
    assert.deepEqual(await (await anon.request(publicHome, 200)).json(), live);
  });

  await t.test('logout invalida a sessão no servidor', async () => {
    const previousCookie = admin.cookie;
    await admin.mutation('/api/auth/logout', 204, 'POST');
    admin.cookie = previousCookie;
    await admin.request('/api/auth/me', 401);
    await admin.request(home + '/rascunho', 401);
  });
});
