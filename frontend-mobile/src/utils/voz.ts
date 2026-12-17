/** Normaliza para comparar fala reconhecida: sem acento, minúsculas, sem pontuação e com espaços únicos. */
export function normalizarFala(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A fala reconhecida contém a palavra secreta? Compara por palavras inteiras (para "luz" não casar com
 * "luzia") e ignora acento/caixa. Palavra vazia nunca casa.
 */
export function contemPalavraSecreta(transcricao: string, palavraSecreta: string): boolean {
  const alvo = normalizarFala(palavraSecreta);
  if (alvo.length < 3) return false;
  return (' ' + normalizarFala(transcricao) + ' ').includes(' ' + alvo + ' ');
}

/** Rótulo de tempo do alerta de voz a partir do fim da validade (24 h de duração). */
export function rotuloAlerta(marcadorExpiraEm: string, agora = Date.now(), duracaoHoras = 24): string {
  const inicio = new Date(marcadorExpiraEm).getTime() - duracaoHoras * 3600_000;
  const min = Math.max(0, Math.round((agora - inicio) / 60_000));
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  return `há ${Math.floor(min / 60)} h`;
}
