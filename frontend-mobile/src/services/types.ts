export type Perfil = 'USUARIO' | 'GESTOR' | 'ADMINISTRADOR';
export type StatusOcorrencia = 'PENDENTE' | 'PUBLICADA' | 'REJEITADA' | 'OCULTA';
export type Relevancia = 'BAIXA' | 'MEDIA' | 'ALTA';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  perfil: Perfil;
  emailVerificado: boolean;
  dataCadastro: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken: string;
  usuario: Usuario;
}

export interface CadastroResponse {
  id: number;
  nome: string;
  email: string;
  emailVerificado: boolean;
  dataCadastro: string;
}

export interface TipoOcorrencia {
  id: number;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  ativo: boolean;
  exigeRevisao: boolean;
}

export interface MarcadorMapa {
  id: number;
  tipoId: number;
  tipoNome: string;
  titulo: string;
  latitude: number;
  longitude: number;
  status: StatusOcorrencia;
  relevancia: string | null;
  dataOcorrencia: string | null;
  /** Fim da validade do marcador (nunca renovada automaticamente). */
  marcadorExpiraEm?: string | null;
  situacaoMarcador?: SituacaoMarcador;
  /** RAPIDA_VOZ: alerta de 24 h; o horário do alerta é marcadorExpiraEm - 24 h. */
  modalidade?: 'PADRAO' | 'RAPIDA_TERCEIRO' | 'RAPIDA_VOZ';
}

export interface MapaOcorrencias {
  itens: MarcadorMapa[];
  limite: number;
  truncado: boolean;
}

export interface PontoCalor {
  latitude: number;
  longitude: number;
  quantidade: number;
  intensidade: number;
}

export interface MapaCalor {
  celulaGraus: number;
  totalOcorrencias: number;
  pontos: PontoCalor[];
  truncado: boolean;
  aviso: string;
}

export interface Ocorrencia {
  id: number;
  tipo: { id: number; nome: string; categoria: string | null };
  titulo: string;
  descricao: string;
  latitude: number;
  longitude: number;
  endereco: string | null;
  dataOcorrencia: string | null;
  dataCadastro: string;
  status: StatusOcorrencia;
  anonimato: boolean;
  /** Preenchido pelo backend só para o autor, GESTOR e ADMINISTRADOR. */
  autorId?: number | null;
  relevancia?: Relevancia | null;
  marcadorExpiraEm?: string | null;
  situacaoMarcador?: SituacaoMarcador;
  totalRenovacoes?: number;
  maxRenovacoes?: number;
}

export interface Pagina<T> {
  itens: T[];
  pagina: number;
  limite: number;
  totalItens: number;
  totalPaginas: number;
}

export interface CriarOcorrenciaPayload {
  tipoOcorrenciaId: number;
  titulo: string;
  descricao: string;
  latitude: number;
  longitude: number;
  endereco?: string;
  dataOcorrencia?: string;
  anonimato?: boolean;
}

export interface Bbox {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

export interface FiltrosMapa {
  tipoId?: number;
  dataInicio?: string;
}

export type PerfilDeslocamento = 'A_PE' | 'BICICLETA';

export interface PontoRota {
  latitude: number;
  longitude: number;
  rotulo?: string | null;
}

export interface ExposicaoRota {
  indice: number | null;
  ocorrenciasProximas: number;
  distanciaBuscaMetros: number;
  periodoDias: number;
  dadosAtualizadosEm: string | null;
  observacao: string | null;
  aviso: string;
}

export interface RotaCalculada {
  id: number | null;
  perfil: PerfilDeslocamento;
  origem: PontoRota;
  destino: PontoRota;
  distanciaMetros: number;
  duracaoSegundos: number;
  /** Coordenadas no formato GeoJSON: [longitude, latitude]. */
  geometria: { tipo: string; coordenadas: [number, number][] };
  exposicao: ExposicaoRota;
  calculadaEm: string;
}

export interface OcorrenciaDetalhe extends Ocorrencia {
  relevancia?: 'BAIXA' | 'MEDIA' | 'ALTA';
}

// ---------------------------------------------------------------------------
// Gestor / Administrador (endpoints restritos do backend)
// ---------------------------------------------------------------------------

export type AcaoModeracao = 'APROVAR' | 'REJEITAR' | 'SOLICITAR_CORRECAO' | 'OCULTAR_TEMPORARIAMENTE';

export interface Moderacao {
  id: number;
  ocorrenciaId: number;
  moderadorId: number;
  acao: AcaoModeracao;
  statusAnterior: StatusOcorrencia;
  statusNovo: StatusOcorrencia;
  justificativa: string | null;
  dataModeracao: string;
}

export interface EventoHistorico {
  id: number;
  acao: string;
  statusAnterior: StatusOcorrencia | null;
  statusNovo: StatusOcorrencia | null;
  descricao: string | null;
  dataEvento: string;
  usuarioId: number | null;
}

export interface Midia {
  id: number;
  ocorrenciaId: number;
  tipo: string;
  tipoConteudo: string;
  nomeArquivo: string;
  descricao: string | null;
  tamanhoBytes: number;
  dataEnvio: string;
  /** Rota autenticada, relativa ao backend (ex.: /api/ocorrencias/42/midias/7/arquivo). */
  arquivoUrl: string;
  /** RELATO ou EVIDENCIA_RENOVACAO. */
  finalidade?: 'RELATO' | 'EVIDENCIA_RENOVACAO';
}

export interface FiltrosGestao {
  status?: StatusOcorrencia;
  tipoId?: number;
}

export interface UsuarioAdmin {
  id: number;
  nome: string;
  email: string;
  perfil: string;
  ativo: boolean;
  emailVerificado: boolean;
  dataCadastro: string;
}

export interface RegistroAuditoria {
  id: number;
  usuarioId: number | null;
  acao: string;
  entidade: string;
  entidadeId: number | null;
  detalhes: string | null;
  dataEvento: string;
}

export interface NovoTipoPayload {
  nome: string;
  descricao?: string;
  categoria?: string;
  exigeRevisao?: boolean;
}

export interface AtualizarTipoPayload {
  nome?: string;
  descricao?: string;
  categoria?: string;
  ativo?: boolean;
  exigeRevisao?: boolean;
}

export type SituacaoMarcador = 'SEM_MARCADOR' | 'ATIVO' | 'ATIVO_JANELA_RENOVACAO' | 'EXPIRADO';

export interface Notificacao {
  id: number;
  tipo: 'MARCADOR_PROXIMO_VENCIMENTO' | 'MARCADOR_EXPIRADO' | 'RENOVACAO_APROVADA' | 'RENOVACAO_REJEITADA';
  ocorrenciaId: number | null;
  titulo: string;
  mensagem: string;
  criadaEm: string;
  lida: boolean;
}

export interface Renovacao {
  id: number;
  ocorrenciaId: number;
  tipo: 'EDICAO' | 'RENOVACAO';
  status: 'PENDENTE' | 'APLICADA' | 'REJEITADA';
  observacao: string | null;
  midiaIds: number[];
  ocorrenciaEvidenciaId: number | null;
  prazoAnterior: string | null;
  prazoNovo: string | null;
  dataSolicitacao: string;
  dataDecisao: string | null;
  justificativaDecisao: string | null;
  excecao: boolean;
}

export interface ConfiguracaoVoz {
  configurada: boolean;
  ativo: boolean;
  palavraChave: string | null;
  dataAtualizacao: string | null;
}

export interface ChamadoEmergencia {
  id: number;
  status: 'ACIONADA' | 'RECEBIDA' | 'ENCAMINHADA' | 'EM_ATENDIMENTO' | 'ENCERRADA' | 'CANCELADA' | 'FALHA';
  latitude: number;
  longitude: number;
  dataAcionamento: string;
  tipoOcorrenciaId: number | null;
  descricao: string | null;
  ocorrenciaId: number | null;
  marcadorExpiraEm: string | null;
  aviso: string;
}

/** Consulta de rota gravada no histórico do usuário (GET /api/rotas), sem geometria. */
export interface RotaResumo {
  id: number;
  origem: string | null;
  destino: string | null;
  origemLatitude: number;
  origemLongitude: number;
  destinoLatitude: number;
  destinoLongitude: number;
  distancia: number | null;
  tempoEstimado: number | null;
  indiceExposicao: number | null;
  dataCalculo: string;
}

/** GET /api/admin/configuracoes — parâmetros operacionais vigentes (somente leitura). */
export interface Configuracao {
  midiasMaxPorOcorrencia: number;
  midiasMaxBytesImagem: number;
  midiasMaxBytesVideo: number;
  midiasMaxBytesAudio: number;
  midiasMaxBytesDocumento: number;
  mapaMaxMarcadores: number;
  mapaMaxLadoBboxGraus: number;
  mapaCalorMaxCelulas: number;
  rotasDistanciaMaximaKm: number;
  rotasExposicaoDistanciaMetros: number;
  rotasExposicaoPeriodoDias: number;
  rotasExposicaoMeiaVidaDias: number;
  emergenciaDuracaoMarcadorHoras: number;
  jwtAccessExpiracaoMinutos: number;
  jwtRefreshExpiracaoDias: number;
}
