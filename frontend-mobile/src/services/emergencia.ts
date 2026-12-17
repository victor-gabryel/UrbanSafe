import { http } from './http';
import type { ChamadoEmergencia, ConfiguracaoVoz } from './types';

export const emergenciaApi = {
  configuracao: () => http.get<ConfiguracaoVoz>('/api/emergencias/configuracao').then((r) => r.data),
  salvarConfiguracao: (palavraChave: string, ativo: boolean) =>
    http.put<ConfiguracaoVoz>('/api/emergencias/configuracao', { palavraChave, ativo }).then((r) => r.data),
  /** Chamado depois que a palavra secreta foi reconhecida NO APARELHO. Nenhum áudio é enviado. */
  acionarPorVoz: (latitude: number, longitude: number, precisaoMetros?: number) =>
    http.post<ChamadoEmergencia>('/api/emergencias/voz', { latitude, longitude, precisaoMetros }).then((r) => r.data),
  meus: () => http.get<ChamadoEmergencia[]>('/api/emergencias/me').then((r) => r.data),
  complementar: (id: number, p: { tipoOcorrenciaId?: number; descricao?: string }) =>
    http.patch<ChamadoEmergencia>(`/api/emergencias/${id}`, p).then((r) => r.data),
  cancelar: (id: number) => http.post<ChamadoEmergencia>(`/api/emergencias/${id}/cancelar`).then((r) => r.data),
  encerrar: (id: number) => http.post<ChamadoEmergencia>(`/api/emergencias/${id}/encerrar`).then((r) => r.data),
};
