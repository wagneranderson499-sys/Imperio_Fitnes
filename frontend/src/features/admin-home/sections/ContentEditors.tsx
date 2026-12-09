import { Card, Image, ImageInput, OrderButtons, TextField, Toggle } from '../components/Controls';
import { HomePreview } from '../components/HomePreview';
import { field, records } from '../types';
import type { Content, Fields } from '../types';

export type EditorProps = {
  content: Content;
  update: (change: (content: Content) => Content) => void;
  upload: (file: File, apply: (media: { id: string; url: string }) => void) => void;
  confirm: (title: string, message: string, action: () => void) => void;
};

type ObjectSection = 'banner' | 'apresentacao' | 'contato' | 'config_visual';
export function patchSection(update: EditorProps['update'], section: ObjectSection, changes: Fields) {
  update(current => ({ ...current, [section]: { ...current[section], ...changes } }));
}

export function move<T>(items: T[], index: number, step: number): T[] {
  const next = [...items];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
}

export function Banner({ content, update, upload }: EditorProps) {
  const banner = content.banner ?? {};
  const patch = (changes: Fields) => patchSection(update, 'banner', changes);
  return <div className="ah-grid">
    <Card title="Conteúdo do banner">
      <Image value={banner.imagem} alt="Imagem principal do banner" />
      <ImageInput label="Imagem principal" upload={file => upload(file, media => patch({ imagem: media.url, midia_id: media.id }))} />
      {Boolean(banner.imagem) && <button type="button" onClick={() => patch({ imagem: '', midia_id: null })}>Remover imagem do banner</button>}
      <TextField label="Título" value={banner.titulo} change={titulo => patch({ titulo })} />
      <TextField label="Descrição" multiline value={banner.descricao} change={descricao => patch({ descricao })} />
      <div className="ah-grid">
        <TextField label="Texto do botão" value={banner.texto_botao} change={texto_botao => patch({ texto_botao })} />
        <TextField label="Destino do botão" placeholder="#planos ou /cadastro-login.html" value={banner.destino} change={destino => patch({ destino })} />
      </div>
      <Toggle label="Banner ativo" value={banner.ativo} change={ativo => patch({ ativo })} />
    </Card>
    <Card title="Pré-visualização"><HomePreview content={content} only="banner" /></Card>
  </div>;
}

export function About({ content, update, upload, confirm }: EditorProps) {
  const about = content.apresentacao ?? {};
  const items = records(about.diferenciais);
  const patch = (changes: Fields) => patchSection(update, 'apresentacao', changes);
  const edit = (index: number, changes: Fields) => patch({
    diferenciais: items.map((item, i) => i === index ? { ...item, ...changes } : item),
  });

  return <div className="ah-grid">
    <Card title="Texto institucional">
      <TextField label="Título da seção" value={about.titulo} change={titulo => patch({ titulo })} />
      <TextField label="Descrição" multiline value={about.descricao} change={descricao => patch({ descricao })} />
      <TextField label="Horários de funcionamento" multiline value={content.contato?.horarios}
        change={horarios => patchSection(update, 'contato', { horarios })} />
      <Image value={about.imagem} alt="Imagem institucional" />
      <ImageInput label="Imagem da seção" upload={file => upload(file, media => patch({ imagem: media.url, midia_id: media.id }))} />
      {Boolean(about.imagem) && <button type="button" onClick={() => patch({ imagem: '', midia_id: null })}>Remover imagem da apresentação</button>}
      <h3>Diferenciais</h3>
      <button className="ah-primary" type="button" onClick={() => patch({
        diferenciais: [...items, { id: crypto.randomUUID(), titulo: '', descricao: '', ativo: true }],
      })}>Adicionar diferencial</button>
      {!items.length && <p className="ah-muted">Nenhum diferencial cadastrado.</p>}
      {items.map((item, index) => <fieldset className="ah-row" key={field(item.id) || index}>
        <legend>Diferencial {index + 1}</legend>
        <TextField label="Título do diferencial" value={item.titulo} change={titulo => edit(index, { titulo })} />
        <TextField label="Descrição do diferencial" value={item.descricao} change={descricao => edit(index, { descricao })} />
        <Toggle label="Diferencial ativo" value={item.ativo !== false} change={ativo => edit(index, { ativo })} />
        <div className="ah-actions">
          <OrderButtons index={index} length={items.length} move={step => patch({ diferenciais: move(items, index, step) })} />
          <button type="button" className="ah-danger" onClick={() => confirm('Remover diferencial?', 'O diferencial será retirado da edição atual.', () => {
            patch({ diferenciais: items.filter((_, i) => i !== index) });
          })}>Remover</button>
        </div>
      </fieldset>)}
    </Card>
    <Card title="Pré-visualização"><HomePreview content={content} only="apresentacao" /></Card>
  </div>;
}

export function Contact({ content, update }: EditorProps) {
  const contact = content.contato ?? {};
  const input = (key: string, label: string, type = 'text') => <TextField label={label} type={type}
    value={contact[key]} change={value => patchSection(update, 'contato', { [key]: value })} />;
  return <div className="ah-grid">
    <Card title="Informações de contato">
      <div className="ah-grid">{input('whatsapp', 'Nome mostrado no WhatsApp')}{input('link_whatsapp', 'Link do WhatsApp (https://wa.me/ com DDI e DDD)', 'url')}</div>
      <div className="ah-grid">{input('instagram', 'Perfil do Instagram')}{input('link_instagram', 'Link do Instagram', 'url')}</div>
      {input('endereco', 'Endereço')}{input('outros', 'Outros meios de contato')}
    </Card>
    <Card title="Pré-visualização"><HomePreview content={content} only="contato" /></Card>
  </div>;
}
