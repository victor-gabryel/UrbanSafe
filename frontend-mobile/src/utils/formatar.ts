export function dataCurta(iso: string | null | undefined): string {
  if (!iso) return 'Data não informada';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Data não informada';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatarDistancia(metros: number): string {
  return metros < 1000 ? `${Math.round(metros)} m` : `${(metros / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatarDuracao(segundos: number): string {
  const min = Math.max(1, Math.round(segundos / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function dataHora(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return (
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  );
}

/** Converte "dd/mm/aaaa hh:mm" (hh:mm opcional) em Date local; null se inválido. */
export function lerDataHoraBR(texto: string): Date | null {
  const m = texto.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/);
  if (!m) return null;
  const [, dd, mm, aaaa, hh = '12', mi = '00'] = m;
  const d = new Date(Number(aaaa), Number(mm) - 1, Number(dd), Number(hh), Number(mi));
  if (Number.isNaN(d.getTime()) || d.getDate() !== Number(dd) || d.getMonth() !== Number(mm) - 1) return null;
  return d;
}
