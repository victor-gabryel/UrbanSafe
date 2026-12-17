import { http } from './http';
import type { Notificacao, Pagina } from './types';

export const notificacoesApi = {
  listar: (apenasNaoLidas = false, page = 1, limit = 20) =>
    http
      .get<Pagina<Notificacao>>('/api/notificacoes', { params: { apenasNaoLidas, page, limit } })
      .then((r) => r.data),
  contarNaoLidas: () =>
    http.get<{ naoLidas: number }>('/api/notificacoes/nao-lidas/contagem').then((r) => r.data.naoLidas),
  marcarLida: (id: number) => http.patch(`/api/notificacoes/${id}/lida`).then(() => undefined),
  marcarTodasLidas: () => http.post('/api/notificacoes/lidas').then(() => undefined),
};
