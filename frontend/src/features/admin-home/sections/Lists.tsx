import { useState, useEffect } from 'react';
import { api, ApiError } from '../../../lib/api';
import { toast } from '../../../shared/toast.js';
import { DEFAULT_GALLERY, HomePreview } from '../components/HomePreview';
import { Card, Image, ImageInput, OrderButtons, TextField, Toggle } from '../components/Controls';
import { field, orderedRecords } from '../types';
import type { Fields } from '../types';
import type { CatalogPlan } from '../services/springHomeContract';
import { move } from './ContentEditors';
import type { EditorProps } from './ContentEditors';

const itemKey = (item: Fields, index: number) => field(item.id) || 'item-' + index;

type ManagedPlan = CatalogPlan & {ativo:boolean;publico:boolean;revisao:number;limiteAcessosSemana:number|null};
const blankPlan = {nome:'',descricao:'',precoAtual:0,periodicidade:'MENSAL',limiteAcessosSemana:null as number|null,ativo:true,publico:true,beneficios:'',revisao:0};
export function Plans({ content, update, confirm, catalog }: EditorProps & { catalog: CatalogPlan[] }) {
  const [all,setAll]=useState<ManagedPlan[]>([]);
  const [editing,setEditing]=useState<string|null>(null);
  const [form,setForm]=useState(blankPlan);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [ready,setReady]=useState(false);
  const items=orderedRecords(content.planos);
  const benefits=(p:ManagedPlan)=>Array.isArray(p.beneficiosJson)?p.beneficiosJson:[];
  const fields=(p:ManagedPlan)=>({nome:p.nome,descricao:p.descricao,precoAtual:p.precoAtual,periodicidade:p.periodicidade,limiteAcessosSemana:p.limiteAcessosSemana,ativo:p.ativo,publico:p.publico,beneficios:benefits(p).join('\n'),revisao:p.revisao});
  const snapshot=(p:ManagedPlan)=>({id:p.id,nome:p.nome,valor:p.precoAtual,periodo:p.periodicidade,descricao:p.descricao,beneficios:benefits(p),ativo:p.ativo&&p.publico});
  async function load(){const next:ManagedPlan[]=[];for(let page=0;;page++){const r=await api<{items:ManagedPlan[];total:number}>('/admin/planos?size=100&page='+page);next.push(...r.items);if(!r.items.length||next.length>=r.total)break;}setAll(next);setReady(true);return next}
  function reload(){setError('');setReady(false);if(location.pathname.endsWith('/demo')){setError('Você está no modo demonstração. Acesse o Admin Home real para gerenciar os planos do banco.');return;}load().catch(e=>setError(e instanceof ApiError ? 'Erro HTTP '+e.status+': '+(e.detail || (e.status===401||e.status===403?'Entre novamente com a conta administrativa.':'Falha na API de planos.')) : 'Falha ao conectar com o backend: '+String(e)));}
  useEffect(()=>{reload();},[]);
  const write=(plans:Fields[])=>update(c=>({...c,planos:plans.map((p,ordem)=>({...p,ordem}))}));
  async function mutate(id:string|null, data:typeof blankPlan, archive=false, done=''){
    setBusy(true);setError('');
    try{
      const csrf=await api<{headerName:string;token:string}>('/auth/csrf');
      await api('/admin/planos'+(id?'/'+encodeURIComponent(id):''),{method:archive?'DELETE':id?'PUT':'POST',headers:{[csrf.headerName]:csrf.token},body:archive?undefined:JSON.stringify({...data,beneficios:data.beneficios.split('\n').map(x=>x.trim()).filter(Boolean)})});
      const next=await load();
      update(c=>({...c,planos:orderedRecords(c.planos).flatMap(p=>{const live=next.find(x=>x.id===p.id);return live?.ativo&&live.publico?[{...p,...snapshot(live)}]:[];})}));
      try{localStorage.setItem('imperio-home-publicada',String(Date.now()));}catch{}
      setEditing(null);
      // Aviso de sucesso no canto da tela, dizendo onde o plano aparece.
      toast(done||(archive?'Plano '+data.nome+' excluído.':'Plano '+data.nome+(id?' salvo.':' cadastrado.')+(!data.ativo?' Ele está desativado: não aparece na Home e não pode ser dado a alunos.':data.publico?' Ele aparece na Home e no portal do aluno.':' Ele fica só no administrador: não aparece na Home nem no portal, e você atribui ao aluno em Gerenciar alunos.')),'ok');
    }catch(e){const m=e instanceof Error?e.message:'Não foi possível salvar o plano.';setError(m);toast(m,'erro',9000);}finally{setBusy(false)}
  }
  const available=ready?all:catalog.map(p=>({...p,ativo:true,publico:true,revisao:0,limiteAcessosSemana:null}));
  // Todo plano ativo e visível para todos aparece na Home: os escolhidos antes guardam a ordem e o destaque, os novos entram no fim.
  const homeList:Fields[]=[...items.filter(p=>available.some(x=>x.id===p.id&&x.ativo&&x.publico)),...available.filter(p=>p.ativo&&p.publico&&!items.some(x=>x.id===p.id)).map(p=>({...snapshot(p),destaque:false}))];
  const preview={...content,planos:homeList.map(p=>{const live=available.find(x=>x.id===p.id);return live?{...p,...snapshot(live)}:p})};
  return <div className="ah-grid"><div>
    <Card title="Gerenciar planos">
      {error&&<div role="alert"><p className="ah-alert">{error}</p>{location.pathname.endsWith("/demo")?<a href="/admin/home">Abrir Admin Home real</a>:<button type="button" onClick={reload}>Tentar novamente</button>}</div>}
      <button type="button" className="ah-primary" disabled={!ready||busy} onClick={()=>{setForm({...blankPlan});setEditing('new')}}>+ Cadastrar plano</button>
      {available.map(p=><div className="ah-row" key={p.id}><strong>{p.nome}</strong><p>{Number(p.precoAtual).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · {p.periodicidade} · {p.ativo?'Ativo':'Inativo'} · {p.publico?'Visível para todos':'Só no administrador'}</p>
        <div className="ah-actions">
          <button type="button" disabled={!ready||busy} onClick={()=>{setForm(fields(p));setEditing(p.id)}}>Editar</button>
          <button type="button" disabled={!ready||busy} onClick={()=>void mutate(p.id,{...fields(p),ativo:!p.ativo},false,p.ativo?'Plano '+p.nome+' desativado.'+(p.publico?' Ele saiu da Home e do portal do aluno.':''):'Plano '+p.nome+' ativado.'+(p.publico?' Ele aparece na Home e no portal do aluno.':' Ele continua só no administrador: você atribui ao aluno em Gerenciar alunos.'))}>{p.ativo?'Desativar':'Ativar'}</button>
          <button type="button" className="ah-danger" disabled={!ready||busy} onClick={()=>confirm('Excluir o plano '+p.nome+'?','Ele sai desta lista, da Home e do portal. O histórico de quem já teve esse plano continua guardado. Se ainda houver aluno nele, o sistema avisa e não exclui.',()=>void mutate(p.id,fields(p),true))}>Excluir</button>
        </div></div>)}
      {ready&&!all.length&&<p>Nenhum plano cadastrado.</p>}
      {editing!==null&&<form onSubmit={e=>{e.preventDefault();void mutate(editing==='new'?null:editing,form)}} className="ah-row">
        <TextField label="Nome" value={form.nome} change={nome=>setForm(f=>({...f,nome}))}/>
        <TextField label="Descrição" multiline value={form.descricao} change={descricao=>setForm(f=>({...f,descricao}))}/>
        <label className="ah-field">Preço (R$)<input required type="number" min="0" step="0.01" value={form.precoAtual} onChange={e=>setForm(f=>({...f,precoAtual:Number(e.target.value)}))}/></label>
        <label className="ah-field">Periodicidade<select value={form.periodicidade} onChange={e=>setForm(f=>({...f,periodicidade:e.target.value}))}>{['MENSAL','TRIMESTRAL','ANUAL'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="ah-field">Limite semanal (vazio = livre)<input type="number" min="1" max="7" value={form.limiteAcessosSemana??''} onChange={e=>setForm(f=>({...f,limiteAcessosSemana:e.target.value?Number(e.target.value):null}))}/></label>
        <TextField label="Benefícios (um por linha)" multiline value={form.beneficios} change={beneficios=>setForm(f=>({...f,beneficios}))}/>
        <Toggle label="Ativo" value={form.ativo} change={ativo=>setForm(f=>({...f,ativo}))}/>
        <fieldset className="ah-visibility"><legend>Quem vê este plano</legend>
          <label><input type="radio" name="plano-visibilidade" checked={form.publico} onChange={()=>setForm(f=>({...f,publico:true}))}/><span><strong>Visível para todos</strong><small>Aparece na Home e o aluno pode escolher no portal.</small></span></label>
          <label><input type="radio" name="plano-visibilidade" checked={!form.publico} onChange={()=>setForm(f=>({...f,publico:false}))}/><span><strong>Só no administrador</strong><small>Não aparece na Home nem no portal. Só a academia atribui ao aluno, em Gerenciar alunos.</small></span></label>
        </fieldset>
        <button className="ah-primary" disabled={busy} type="submit">Salvar plano</button><button type="button" onClick={()=>setEditing(null)}>Cancelar</button>
      </form>}
    </Card>
    <Card title="Ordem e destaque na Home">{homeList.map((p,i)=><div className="ah-row" key={itemKey(p,i)}><strong>{field(p.nome)}</strong><Toggle label="Destaque" value={p.destaque} change={destaque=>write(homeList.map((x,j)=>i===j?{...x,destaque}:x))}/><OrderButtons index={i} length={homeList.length} move={step=>write(move(homeList,i,step))}/></div>)}<p>Todo plano ativo e visível para todos aparece na Home e no portal do aluno assim que é salvo. Aqui você muda só a ordem e o destaque, e para isso precisa salvar o rascunho e publicar a Home. Para tirar um plano do site sem desativar, marque Só no administrador.</p></Card>
  </div><Card title="Pré-visualização"><HomePreview content={preview} only="planos"/></Card></div>
}


export function Gallery({ content, update, upload, confirm }: EditorProps) {
  const items = orderedRecords(content.galeria);
  const [importing, setImporting] = useState(false);
  // Envia as fotos padrão uma por uma (o envio do painel faz uma de cada vez) e põe na galeria na mesma ordem.
  const importDefaults = () => {
    setImporting(true);
    const next = (i: number) => {
      if (i >= DEFAULT_GALLERY.length) { setImporting(false); return; }
      const [src, legenda] = DEFAULT_GALLERY[i];
      fetch(src).then(r => { if (!r.ok) throw new Error(); return r.blob(); }).then(blob => {
        upload(new File([blob], src.split('/').pop() || 'foto.jpeg', { type: 'image/jpeg' }), media => {
          update(current => {
            const galeria = [...orderedRecords(current.galeria), { id: crypto.randomUUID(), midia_id: media.id, imagem: media.url, legenda, visivel: true }];
            return { ...current, galeria: galeria.map((item, ordem) => ({ ...item, ordem })) };
          });
          setTimeout(() => next(i + 1), 60);
        });
      }).catch(() => setImporting(false));
    };
    next(0);
  };
  const write = (galeria: Fields[]) => update(current => ({ ...current, galeria }));
  const reorder = (galeria: Fields[]) => write(galeria.map((item, ordem) => ({ ...item, ordem })));
  const edit = (index: number, changes: Fields) => write(items.map((item, i) => i === index ? { ...item, ...changes } : item));
  return <div className="ah-grid"><Card title="Galeria de fotos">
    <ImageInput label="Enviar nova foto" upload={file => upload(file, media => {
      reorder([...items, { id: crypto.randomUUID(), midia_id: media.id, imagem: media.url, legenda: '', visivel: true }]);
    })} />
    {!items.length && <div className="ah-default-gallery">
      <p className="ah-muted">A galeria daqui está vazia, então a Home mostra as 6 fotos padrão do site, abaixo. Traga essas fotos para cá para poder trocar, esconder, reordenar ou apagar cada uma. Depois, salve o rascunho e publique.</p>
      <div className="ah-default-thumbs">{DEFAULT_GALLERY.map(([src, legenda]) => <img key={src} src={src} alt={legenda} />)}</div>
      <button type="button" className="ah-primary" disabled={importing} onClick={importDefaults}>{importing ? 'Trazendo as fotos…' : 'Trazer as 6 fotos para a galeria'}</button>
    </div>}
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
