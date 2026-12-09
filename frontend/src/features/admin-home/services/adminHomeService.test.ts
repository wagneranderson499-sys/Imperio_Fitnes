import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomePreview } from '../components/HomePreview';
import { createDemoService, spring } from './adminHomeService';
import { fromSpring, initialContent, toSpring } from './springHomeContract';
import { imageUrl, sameSnapshot, validate } from '../types';

afterEach(() => vi.unstubAllGlobals());
const response = (data: unknown) => new Response(JSON.stringify(data));
const version = { id: 'v', revisao: 2, status: 'RASCUNHO', numeroVersao: 1, publicadaEm: null,
  conteudo: { ...toSpring(initialContent), planos: [] } };

describe('Admin Home com Spring Boot', () => {
  it('obtém CSRF antes do login e do logout e aceita 204', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(response({ headerName: 'X-CSRF-TOKEN', token: 'antes' }))
      .mockResolvedValueOnce(response({ id: 'admin', papel: 'ADMIN' }))
      .mockResolvedValueOnce(response({ headerName: 'X-CSRF-TOKEN', token: 'depois' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    await spring.login('admin@example.test', 'fixture');
    await expect(spring.logout()).resolves.toBeUndefined();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/csrf', '/api/auth/admin/login', '/api/auth/csrf', '/api/auth/logout',
    ]);
    expect(new Headers(fetch.mock.calls[1][1]?.headers).get('X-CSRF-TOKEN')).toBe('antes');
    expect(new Headers(fetch.mock.calls[3][1]?.headers).get('X-CSRF-TOKEN')).toBe('depois');
    expect(fetch.mock.calls.every(([, options]) => options?.credentials === 'include')).toBe(true);
  });

  it('exige papel ADMIN e trata rascunho ausente como revisão zero', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(response({ id: 'aluno', papel: 'ALUNO' }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    await expect(spring.profile()).rejects.toMatchObject({ status: 401 });
    await expect(spring.draft()).resolves.toEqual({ id: null, revisao: 0, conteudo: {} });
  });

  it('consulta publicação sem cache para inicializar o editor com a versão atual', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response({ publicada: false }));
    vi.stubGlobal('fetch', fetch);
    await expect(spring.published()).resolves.toEqual({ id: null, revisao: 0, conteudo: {} });
    expect(fetch.mock.calls[0]).toEqual(['/api/public/home', expect.objectContaining({ cache: 'no-store' })]);
  });

  it('envia somente o DTO de escrita com revisão e conserva o 409 sem reenviar', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(response({ headerName: 'X-CSRF-TOKEN', token: 'fixture' }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'Rascunho alterado.' }), { status: 409 }));
    vi.stubGlobal('fetch', fetch);
    const content = { ...initialContent, planos: [{ id: 'plano', nome: 'Somente exibição', destaque: true }] };
    await expect(spring.save(content, 7)).rejects.toMatchObject({ status: 409, detail: 'Rascunho alterado.' });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({
      revisao: 7, conteudo: { ...toSpring(initialContent), planos: [{ planoId: 'plano', destaque: true }] },
    });
  });

  it('publica e restaura com os identificadores e revisões exigidos', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    for (let i = 0; i < 2; i++) fetch.mockResolvedValueOnce(response({ headerName: 'X-CSRF-TOKEN', token: 'fixture' }))
      .mockResolvedValueOnce(response(version));
    vi.stubGlobal('fetch', fetch);
    await spring.publish(fromSpring(version));
    await spring.restore('historica', 3);
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ id: 'v', revisao: 2 });
    expect(fetch.mock.calls[3][0]).toBe('/api/admin/home/versoes/historica/restaurar');
    expect(JSON.parse(String(fetch.mock.calls[3][1]?.body))).toEqual({ revisaoRascunho: 3 });
  });

  it('envia file e alt em multipart com CSRF', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(response({ headerName: 'X-CSRF-TOKEN', token: 'fixture' }))
      .mockResolvedValueOnce(response({ id: 'm', previewUrl: '/api/admin/midias/m' }));
    vi.stubGlobal('fetch', fetch);
    const file = new File(['fixture'], 'foto.png', { type: 'image/png' });
    await expect(spring.upload(file)).resolves.toEqual({ id: 'm', url: '/api/admin/midias/m' });
    const [url, options] = fetch.mock.calls[1];
    expect(url).toBe('/api/admin/uploads');
    expect((options?.body as FormData).get('file')).toEqual(file);
    expect((options?.body as FormData).get('alt')).toBe('foto');
    expect(new Headers(options?.headers).has('Content-Type')).toBe(false);
  });

  it('usa URLs distintas na prévia e na publicação e renderiza texto de forma segura', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const data = { ...version, conteudo: { ...version.conteudo,
      banner: { ...version.conteudo.banner, imagemId: id, ativo: true, titulo: '<script>exemplo</script>' } } };
    const draft = fromSpring(data);
    expect(imageUrl(draft.conteudo.banner?.imagem)).toBe('/api/admin/midias/' + id);
    expect(fromSpring(data, true).conteudo.banner?.imagem).toBe('/api/public/midias/' + id);
    expect(imageUrl('/api/admin/midias/../x')).toBe('');
    const html = renderToStaticMarkup(createElement(HomePreview, { content: draft.conteudo }));
    expect(html).toContain('&lt;script&gt;exemplo&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('valida âncoras, texto e diferenças de snapshots', () => {
    expect(validate(initialContent)).toBeNull();
    expect(validate({ ...initialContent, banner: { ...initialContent.banner, destino: 'https://example.test' } })).toMatch(/Banner/);
    expect(validate({ ...initialContent, contato: { whatsapp: 'Império Fitness', link_whatsapp: 'https://wa.me/abc' } })).toMatch(/Contato/);
    expect(validate({ ...initialContent, contato: { whatsapp: 'Império Fitness', link_whatsapp: 'https://wa.me/5591985855804' } })).toBeNull();
    expect(sameSnapshot({ a: [1, 2], b: 3 }, { b: 3, a: [1, 2] })).toBe(true);
    expect(sameSnapshot({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
  });

  it('isola o estado da demonstração', async () => {
    const demo = createDemoService();
    const draft = await demo.save(initialContent, 0);
    await demo.publish(draft);
    expect((await demo.published()).id).toBe(draft.id);
    expect((await createDemoService().published()).id).toBeNull();
  });
});
