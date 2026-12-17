import { http } from './http';
import type { Midia, Pagina, Renovacao } from './types';

export const marcadoresApi = {
  /** Envia UMA NOVA mídia como evidência de renovação (autor, marcador publicado e não vencido). */
  enviarEvidencia: (ocorrenciaId: number, arquivo: { uri: string; name: string; type: string }) => {
    const form = new FormData();
    form.append('arquivo', arquivo as unknown as Blob);
    return http
      .post<Midia>(`/api/ocorrencias/${ocorrenciaId}/midias/evidencia`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
        transformRequest: (d) => d,
      })
      .then((r) => r.data);
  },
  /** Pede a renovação. Exige nova evidência: mídias de evidência e/ou uma nova ocorrência próxima. */
  solicitar: (ocorrenciaId: number, p: { midiaIds?: number[]; ocorrenciaEvidenciaId?: number; observacao?: string }) =>
    http.post<Renovacao>(`/api/ocorrencias/${ocorrenciaId}/renovacoes`, p).then((r) => r.data),
  historico: (ocorrenciaId: number) =>
    http.get<Renovacao[]>(`/api/ocorrencias/${ocorrenciaId}/renovacoes`).then((r) => r.data),
  midias: (ocorrenciaId: number) => http.get<Midia[]>(`/api/ocorrencias/${ocorrenciaId}/midias`).then((r) => r.data),
  /** Remove o MARCADOR (autor de ocorrência publicada). Nada é apagado: o histórico é preservado. */
  removerMarcador: (ocorrenciaId: number) => http.delete(`/api/ocorrencias/${ocorrenciaId}`).then(() => undefined),

  // ---- equipe (GESTOR e ADMINISTRADOR)
  pendentes: (page = 1, limit = 20) =>
    http
      .get<Pagina<Renovacao>>('/api/admin/ocorrencias/renovacoes/pendentes', { params: { page, limit } })
      .then((r) => r.data),
  decidir: (solicitacaoId: number, aprovar: boolean, justificativa?: string, excecao?: boolean) =>
    http
      .post<Renovacao>(`/api/admin/ocorrencias/renovacoes/${solicitacaoId}/decisao`, { aprovar, justificativa, excecao })
      .then((r) => r.data),
  reativar: (ocorrenciaId: number, justificativa: string) =>
    http.post(`/api/admin/ocorrencias/${ocorrenciaId}/reativar-marcador`, { justificativa }).then((r) => r.data),
};
