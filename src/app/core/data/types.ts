// ===== Martelo — Leilões: domínio =====

export type AuctionStatus = 'agendado' | 'aberto' | 'encerrado'
export type LotStatus = 'aberto' | 'arrematado' | 'sem-lance' | 'retirado'
export type PaymentStatus = 'pendente' | 'pago' | 'atrasado'

export interface Category {
  id: number
  slug: string
  name: string
  /** Nome de um ícone do IconBase. */
  icon: string
  /** Cor de destaque em hexadecimal. */
  color: string
}

/**
 * Leiloeiro responsável pelo pregão. O SPEC referencia `auctioneerId` em
 * `Auction`, então o cadastro existe como entidade própria.
 */
export interface Auctioneer {
  id: number
  name: string
  /** Matrícula na junta comercial (JUCESP, JUCERJA…). */
  registration: string
  avatar: string
  phone: string
}

export interface Auction {
  id: number
  slug: string
  title: string
  description: string
  /** Texto do edital, em parágrafos. */
  notice: string[]
  status: AuctionStatus
  opensAt: string
  closesAt: string
  /** Comissão do leiloeiro em % sobre o valor do arremate (ex.: 5 = 5%). */
  commissionPercent: number
  auctioneerId: number
  categoryIds: number[]
  /** Condições de pagamento exibidas na página do pregão. */
  paymentTerms: string[]
  /** Cidade/UF onde os lotes ficam para visitação. */
  location: string
  coverSeed: string
}

export interface Lot {
  id: number
  slug: string
  auctionId: number
  /** Número do lote dentro do pregão. */
  number: number
  title: string
  description: string
  /** Laudo de vistoria/avaliação. */
  report: string
  categoryId: number
  /** Sementes das fotos (helper de imagem determinístico). */
  seeds: string[]
  startPrice: number
  increment: number
  /** `null` quando o lote não tem preço de reserva. */
  reservePrice: number | null
  closesAt: string
  status: LotStatus
  views: number
  watchers: number
}

export interface Bid {
  id: number
  lotId: number
  bidderId: number
  amount: number
  at: string
  /** Lance disparado pelo robô a partir do teto do participante. */
  auto: boolean
  canceled: boolean
}

/**
 * Teto de lance automático de um participante em um lote. O robô cobre a
 * diferença pelo incremento mínimo enquanto o teto permitir.
 */
export interface AutoBid {
  id: number
  lotId: number
  bidderId: number
  maxAmount: number
  createdAt: string
}

export interface Bidder {
  id: number
  name: string
  email: string
  avatar: string
  /** CPF ou CNPJ mascarado. */
  document: string
  joinedAt: string
  /** Limite de crédito aprovado; `null` = sem limite. */
  limit: number | null
  blocked: boolean
  /** Pregões em que está habilitado. */
  auctionIds: number[]
}

export interface Award {
  lotId: number
  bidderId: number
  amount: number
  at: string
  /** Comissão do leiloeiro já calculada sobre `amount`. */
  commission: number
  payment: PaymentStatus
  paidAt: string | null
}

/** Ponto de uma série temporal (gráfico de lances por dia). */
export interface SeriesPoint {
  label: string
  value: number
}

/** Resultado da validação de um lance. */
export type BidError = 'closed' | 'below-minimum' | 'blocked' | 'over-limit' | 'not-enabled'

export interface BidResult {
  ok: boolean
  error?: BidError
  /** Mínimo exigido quando o erro é `below-minimum`. */
  minimum?: number
  /** Limite do participante quando o erro é `over-limit`. */
  limit?: number
  /** Lance criado quando `ok`. */
  bid?: Bid
  /** Lances que o robô disparou logo depois (lance automático de terceiros). */
  autoBids?: Bid[]
}

/** Classificação de um lote em "Meus lances". */
export type MyBidGroup = 'ganhando' | 'coberto' | 'arrematado'
