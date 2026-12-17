/**
 * Tokens de design do UrbanSafe, espelhando o protótipo (index.css do Figma Make).
 * Mantenha os nomes: todo o app importa `colors`, `radius` e `shadow` daqui.
 */
export const colors = {
  primary: '#1565C0',
  primaryDark: '#0D47A1',
  primaryMid: '#1976D2',
  primaryLight: '#EFF6FF',
  secondary: '#0F766E',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  text: '#172033',
  muted: '#64748B',
  danger: '#DC2626',
  success: '#16A34A',
  warning: '#F59E0B',
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 24, pill: 999 };

export const shadow = {
  shadowColor: '#0B1F3F',
  shadowOpacity: 0.1,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
};

/** Famílias da fonte DM Sans (carregadas em app/_layout.tsx). */
export const fonts = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
};

/** Cores dos marcadores por tipo. Tipos não mapeados usam a paleta por id. */
const POR_NOME: Record<string, string> = {
  roubo: '#DC2626',
  furto: '#F59E0B',
  'tentativa de furto ou roubo': '#EA580C',
  'furto ou roubo de veiculo': '#7C3AED',
  'dano ao patrimonio': '#6366F1',
  estelionato: '#0891B2',
  ameaca: '#DB2777',
  agressao: '#BE123C',
  assedio: '#C026D3',
  'violencia domestica': '#9F1239',
  'trafico de drogas': '#475569',
  'disparo de arma de fogo': '#B91C1C',
};
const PALETA = ['#0F766E', '#7B3FE4', '#3D4B63', '#C2185B', '#2E7D32', '#0277BD', '#8D6E63'];

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function corDoTipo(tipoId: number, nome: string): string {
  const n = normalizar(nome);
  if (POR_NOME[n]) return POR_NOME[n];
  return PALETA[Math.abs(tipoId) % PALETA.length];
}
