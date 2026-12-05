import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { field, imageUrl } from '../types';

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="ah-card"><h2>{title}</h2>{children}</section>;
}

export function TextField({ label, value, change, multiline, type = 'text', placeholder }: {
  label: string;
  value: unknown;
  change: (value: string) => void;
  multiline?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return <label className="ah-field">{label}
    {multiline
      ? <textarea rows={3} value={field(value)} onChange={event => change(event.target.value)} />
      : <input type={type} value={field(value)} placeholder={placeholder} onChange={event => change(event.target.value)} />}
  </label>;
}

export function Toggle({ label, value, change }: {
  label: string; value: unknown; change: (value: boolean) => void;
}) {
  return <label className="ah-toggle"><input type="checkbox" checked={value === true} onChange={event => change(event.target.checked)} />{label}</label>;
}

export function Image({ value, alt }: { value: unknown; alt: string }) {
  const url = imageUrl(value);
  return url ? <img className="ah-image" src={url} alt={alt} /> : <div className="ah-image-empty">Nenhuma imagem selecionada</div>;
}

export function ImageInput({ label, upload }: { label: string; upload: (file: File) => void }) {
  return <label className="ah-field">{label}
    <input type="file" accept="image/jpeg,image/png" onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) upload(file);
    }} />
  </label>;
}

export function OrderButtons({ index, length, move }: { index: number; length: number; move: (step: number) => void }) {
  return <>
    <button type="button" aria-label="Mover para cima" disabled={index === 0} onClick={() => move(-1)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg></button>
    <button type="button" aria-label="Mover para baixo" disabled={index === length - 1} onClick={() => move(1)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
  </>;
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const panel = dialog.current!;
    const trigger = document.activeElement;
    panel.showModal();
    heading.current?.focus();
    return () => {
      panel.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);
  return <dialog ref={dialog} className="ah-dialog" aria-label={title} onCancel={event => {
    event.preventDefault();
    close();
  }}>
    <header className="ah-actions ah-dialog-header">
      <h2 ref={heading} tabIndex={-1}>{title}</h2>
      <button type="button" onClick={close}>Fechar</button>
    </header>
    {children}
  </dialog>;
}
