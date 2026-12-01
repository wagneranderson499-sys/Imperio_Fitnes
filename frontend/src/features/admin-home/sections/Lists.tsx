import { useState } from 'react';
import { HomePreview } from '../components/HomePreview';
import { Card, Image, ImageInput, OrderButtons, TextField, Toggle } from '../components/Controls';
import { field, orderedRecords } from '../types';
import type { Fields } from '../types';
import type { CatalogPlan } from '../services/springHomeContract';
import { move } from './ContentEditors';
import type { EditorProps } from './ContentEditors';

const itemKey = (item: Fields, index: number) => field(item.id) || 'item-' + index;

export function Plans({ content, update, confirm, catalog }: EditorProps & { catalog: CatalogPlan[] }) {
  const items = orderedRecords(content.planos);
  const [selection, select] = useState('');
  const available = catalog.filter(plan => !items.some(item => item.id === plan.id));
  const write = (plans: Fields[]) => update(current => ({
    ...current, planos: plans.map((item, ordem) => ({ ...item, ordem })),
  }));

  return <div className="ah-grid"><div>
    <Card title="Planos na Home">
      {!items.length && <p className="ah-muted">Nenhum plano selecionado.</p>}
      {items.map((item, index) => <div className="ah-row ah-list-row" key={itemKey(item, index)}>
        <div>
          <strong>{field(item.nome)}</strong>
          <p className="ah-muted">R$ {field(item.valor)} · {field(item.periodo)}</p>
          <Toggle label="Plano em destaque" value={item.destaque}
            change={destaque => write(items.map((plan, i) => i === index ? { ...plan, destaque } : plan))} />
        </div>
        <div className="ah-actions">
          <OrderButtons index={index} length={items.length} move={step => write(move(items, index, step))} />
          <button type="button" className="ah-danger" onClick={() => confirm('Retirar plano da Home?',
            'O plano comercial continua disponível no catálogo.', () => write(items.filter((_, i) => i !== index)))}>Retirar</button>
        </div>
      </div>)}
    </Card>
    <Card title="Catálogo comercial">
      <p>Selecione um plano público e ativo. Nome, preço e condições são geridos no catálogo.</p>
      {available.length > 0 ? <>
        <label className="ah-field">Plano disponível
          <select value={selection} onChange={event => select(event.target.value)}>
            <option value="">Selecione um plano</option>
            {available.map(plan => <option key={plan.id} value={plan.id}>{plan.nome}</option>)}
          </select>
        </label>
        <button type="button" className="ah-primary" disabled={!selection || items.length >= 30} onClick={() => {
          const plan = available.find(item => item.id === selection);
          if (!plan) return;
          write([...items, { id: plan.id, nome: plan.nome, valor: plan.precoAtual, periodo: plan.periodicidade,
            descricao: plan.descricao, beneficios: plan.beneficiosJson, ativo: true, destaque: false }]);
          select('');
        }}>Adicionar à Home</button>
      </> : <p className="ah-muted">Nenhum plano disponível para adicionar.</p>}
    </Card></div><Card title="Pré-visualização"><HomePreview content={content} only="planos" /></Card>
  </div>;
}

export function Gallery({ content, update, upload, confirm }: EditorProps) {
  const items = orderedRecords(content.galeria);
  const write = (galeria: Fields[]) => update(current => ({ ...current, galeria }));
  const reorder = (galeria: Fields[]) => write(galeria.map((item, ordem) => ({ ...item, ordem })));
  const edit = (index: number, changes: Fields) => write(items.map((item, i) => i === index ? { ...item, ...changes } : item));
  return <div className="ah-grid"><Card title="Galeria de fotos">
    <ImageInput label="Enviar nova foto" upload={file => upload(file, media => {
      reorder([...items, { id: crypto.randomUUID(), midia_id: media.id, imagem: media.url, legenda: '', visivel: true }]);
    })} />
    {!items.length && <p className="ah-muted">Nenhuma foto na galeria.</p>}
    {items.map((item, index) => <div className="ah-row ah-gallery-row" key={itemKey(item, index)}>
      <Image value={item.imagem} alt={field(item.legenda) || 'Foto ' + (index + 1)} />
      <div>
        <TextField label={'Legenda da foto ' + (index + 1)} value={item.legenda} change={legenda => edit(index, { legenda })} />
        <Toggle label="Exibir na Home" value={item.visivel !== false} change={visivel => edit(index, { visivel })} />
        <ImageInput label="Substituir imagem" upload={file => upload(file, media => edit(index, { imagem: media.url, midia_id: media.id }))} />
        <div className="ah-actions">
          <OrderButtons index={index} length={items.length} move={step => reorder(move(items, index, step))} />
          <button type="button" className="ah-danger" onClick={() => confirm('Remover foto?',
            'A foto será retirada da galeria na edição atual.', () => reorder(items.filter((_, i) => i !== index)))}>Remover</button>
        </div>
      </div>
    </div>)}
  </Card><Card title="Pré-visualização"><HomePreview content={content} only="galeria" /></Card></div>;
}
