// Tipos do módulo de efeitos visuais (efeitos.js), para os arquivos TypeScript.
export function menosMovimento(): boolean;
export function temMouse(): boolean;
export function voltarAoTopo(opcoes?: {depois?: number}): HTMLButtonElement;
export function surgir(elementos: Iterable<Element>, opcoes?: {intervalo?: number}): void;
export function botaoMagnetico(el: HTMLElement | null, opcoes?: {forca?: number; raio?: number}): void;
export function holofote(area: HTMLElement | null, seletor: string): void;
export function menuQueEncolhe(el: HTMLElement | null, opcoes?: {limite?: number; classe?: string}): void;
