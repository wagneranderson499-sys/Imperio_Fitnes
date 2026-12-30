import { useEffect, useState } from 'react';

export const portalSections = {
  visao: 'Visão geral',
  cadastrar: 'Gerenciar alunos',
  treinos: 'Gestão de treinos',
  biblioteca: 'Biblioteca de exercícios',
  planos: 'Planos',
  pagamentos: 'Pagamentos e mensalidades',
  relatorios: 'Relatórios',
  catraca: 'Catraca',
  notificacoes: 'Notificações',
} as const;

export type PortalSection = keyof typeof portalSections;
export const portalSectionIds = Object.keys(portalSections) as PortalSection[];

/**
 * Área do Admin do Portal dentro da página única de administração.
 * O script do portal (src/pages/admin-portal.js) é carregado só na primeira vez
 * que a área é aberta e continua montado depois, para não perder o estado.
 */
export function PortalPanel({ active }: { active: boolean }) {
  const [started, setStarted] = useState(active);

  useEffect(() => { if (active) setStarted(true); }, [active]);

  useEffect(() => {
    // @ts-ignore módulo JavaScript sem declaração de tipos
    if (started) void import('../../../pages/admin-portal.js');
  }, [started]);

  if (!started) return null;
  return <div className="ah-portal" style={active ? undefined : { display: 'none' }}>
    <p className="note">Carregando sessão administrativa…</p>
    <div id="feedback" role="status" aria-live="polite"></div>
    <div id="screen"></div>
    <dialog className="modal" id="modal"></dialog>
  </div>;
}
