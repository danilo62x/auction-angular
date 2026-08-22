import type {
  Auction,
  Auctioneer,
  Award,
  Bid,
  Bidder,
  Category,
  Lot,
  MyBidGroup,
  SeriesPoint,
} from './types'

// ---- Lookups ------------------------------------------------------------

export const auctionById = (list: Auction[], id: number) => list.find((a) => a.id === id)
export const auctionBySlug = (list: Auction[], slug: string) => list.find((a) => a.slug === slug)
export const lotById = (list: Lot[], id: number) => list.find((l) => l.id === id)
export const lotBySlug = (list: Lot[], slug: string) => list.find((l) => l.slug === slug)
export const bidderById = (list: Bidder[], id: number) => list.find((b) => b.id === id)
export const categoryById = (list: Category[], id: number) => list.find((c) => c.id === id)
export const categoryBySlug = (list: Category[], slug: string) => list.find((c) => c.slug === slug)
export const auctioneerById = (list: Auctioneer[], id: number) => list.find((a) => a.id === id)
export const awardOfLot = (list: Award[], lotId: number) => list.find((a) => a.lotId === lotId)

// ---- Lances -------------------------------------------------------------

/** Lances válidos do lote, do mais recente para o mais antigo. */
export function bidsOfLot(bids: Bid[], lotId: number): Bid[] {
  return bids
    .filter((b) => b.lotId === lotId && !b.canceled)
    .sort((a, b) => b.amount - a.amount || b.at.localeCompare(a.at))
}

/** Histórico completo do lote, inclusive lances cancelados (área do leiloeiro). */
export function allBidsOfLot(bids: Bid[], lotId: number): Bid[] {
  return bids.filter((b) => b.lotId === lotId).sort((a, b) => b.at.localeCompare(a.at))
}

/** Maior lance não cancelado — a origem de todo preço exibido. */
export function topBid(bids: Bid[], lotId: number): Bid | undefined {
  return bidsOfLot(bids, lotId)[0]
}

/** Preço atual: derivado do maior lance válido, nunca gravado no lote. */
export function currentPrice(lot: Lot, bids: Bid[]): number {
  const top = topBid(bids, lot.id)
  return top ? top.amount : lot.startPrice
}

/** Mínimo aceito no próximo lance. */
export function minimumBid(lot: Lot, bids: Bid[]): number {
  const top = topBid(bids, lot.id)
  return top ? top.amount + lot.increment : lot.startPrice
}

export function bidCount(bids: Bid[], lotId: number): number {
  return bids.filter((b) => b.lotId === lotId && !b.canceled).length
}

/** Quantos participantes distintos deram lance no lote. */
export function bidderCount(bids: Bid[], lotId: number): number {
  return new Set(bids.filter((b) => b.lotId === lotId && !b.canceled).map((b) => b.bidderId)).size
}

export function isWinning(bids: Bid[], lotId: number, bidderId: number): boolean {
  return topBid(bids, lotId)?.bidderId === bidderId
}

/** O maior lance alcança o preço de reserva? Lote sem reserva sempre alcança. */
export function reserveMet(lot: Lot, bids: Bid[]): boolean {
  if (lot.reservePrice === null) return true
  const top = topBid(bids, lot.id)
  return top ? top.amount >= lot.reservePrice : false
}

/**
 * Lote encerrado sem venda porque a reserva não foi atingida — a página avisa
 * o participante sem nunca revelar o valor da reserva.
 */
export function reserveUnmet(lot: Lot, bids: Bid[]): boolean {
  return lot.status === 'sem-lance' && lot.reservePrice !== null && bidCount(bids, lot.id) > 0
}

/** Comissão do leiloeiro sobre o valor arrematado, arredondada em centavos. */
export function commissionOf(amount: number, commissionPercent: number): number {
  return Math.round(amount * commissionPercent) / 100
}

// ---- Lotes --------------------------------------------------------------

const byNumber = (a: Lot, b: Lot) => a.number - b.number

export function lotsOfAuction(lots: Lot[], auctionId: number): Lot[] {
  return lots.filter((l) => l.auctionId === auctionId).sort(byNumber)
}

export function lotsOfCategory(lots: Lot[], categoryId: number): Lot[] {
  return lots.filter((l) => l.categoryId === categoryId)
}

/** Lotes de pregões abertos que ainda aceitam lance. */
export function liveLots(lots: Lot[], auctions: Auction[]): Lot[] {
  const open = new Set(auctions.filter((a) => a.status === 'aberto').map((a) => a.id))
  return lots.filter((l) => l.status === 'aberto' && open.has(l.auctionId))
}

/** Lotes ao vivo que encerram dentro das próximas `hours` horas. */
export function closingWithin(lots: Lot[], auctions: Auction[], hours: number, now = Date.now()): Lot[] {
  const limit = now + hours * 3_600_000
  return liveLots(lots, auctions)
    .filter((l) => {
      const t = new Date(l.closesAt).getTime()
      return t > now && t <= limit
    })
    .sort((a, b) => a.closesAt.localeCompare(b.closesAt))
}

/** Lotes ao vivo ordenados por quem encerra primeiro. */
export function closingSoon(lots: Lot[], auctions: Auction[], limit = 6, now = Date.now()): Lot[] {
  return liveLots(lots, auctions)
    .filter((l) => new Date(l.closesAt).getTime() > now)
    .sort((a, b) => a.closesAt.localeCompare(b.closesAt))
    .slice(0, limit)
}

/** Lotes parecidos: mesma categoria, fora o próprio lote. */
export function similarLots(lots: Lot[], lot: Lot, limit = 4): Lot[] {
  const same = lots.filter((l) => l.id !== lot.id && l.categoryId === lot.categoryId)
  const rest = lots.filter((l) => l.id !== lot.id && l.categoryId !== lot.categoryId && l.auctionId === lot.auctionId)
  return [...same, ...rest].slice(0, limit)
}

export type LotSort = 'closing' | 'price-asc' | 'price-desc' | 'bids' | 'number'

export function sortLots(lots: Lot[], bids: Bid[], sort: LotSort): Lot[] {
  const copy = [...lots]
  switch (sort) {
    case 'price-asc':
      return copy.sort((a, b) => currentPrice(a, bids) - currentPrice(b, bids))
    case 'price-desc':
      return copy.sort((a, b) => currentPrice(b, bids) - currentPrice(a, bids))
    case 'bids':
      return copy.sort((a, b) => bidCount(bids, b.id) - bidCount(bids, a.id))
    case 'closing':
      return copy.sort((a, b) => a.closesAt.localeCompare(b.closesAt))
    default:
      return copy.sort(byNumber)
  }
}

/** Busca simples por título, descrição e número do lote. */
export function searchLots(lots: Lot[], term: string): Lot[] {
  const q = term.trim().toLowerCase()
  if (!q) return lots
  return lots.filter(
    (l) =>
      l.title.toLowerCase().includes(q) ||
      l.description.toLowerCase().includes(q) ||
      String(l.number) === q
  )
}

// ---- Pregões ------------------------------------------------------------

export function auctionsByStatus(auctions: Auction[], status: Auction['status']): Auction[] {
  return auctions.filter((a) => a.status === status)
}

/** Pregão em destaque na home: o aberto que encerra primeiro. */
export function featuredAuction(auctions: Auction[]): Auction | undefined {
  return auctionsByStatus(auctions, 'aberto').sort((a, b) => a.closesAt.localeCompare(b.closesAt))[0]
}

/** Soma dos preços atuais dos lotes de um pregão. */
export function auctionVolume(lots: Lot[], bids: Bid[], auctionId: number): number {
  return lotsOfAuction(lots, auctionId).reduce((sum, lot) => sum + currentPrice(lot, bids), 0)
}

// ---- Arremates ----------------------------------------------------------

export interface AwardRow {
  award: Award
  lot: Lot
  auction: Auction
  bidder: Bidder | undefined
  total: number
}

/** Arremates enriquecidos com lote, pregão, comprador e total (valor + comissão). */
export function awardRows(
  awards: Award[],
  lots: Lot[],
  auctions: Auction[],
  bidders: Bidder[]
): AwardRow[] {
  return awards
    .map((award) => {
      const lot = lotById(lots, award.lotId)
      if (!lot) return null
      const auction = auctionById(auctions, lot.auctionId)
      if (!auction) return null
      return {
        award,
        lot,
        auction,
        bidder: bidderById(bidders, award.bidderId),
        total: award.amount + award.commission,
      }
    })
    .filter((row): row is AwardRow => row !== null)
    .sort((a, b) => b.award.at.localeCompare(a.award.at))
}

/** Últimos arremates, para a vitrine da home. */
export function latestAwards(
  awards: Award[],
  lots: Lot[],
  auctions: Auction[],
  bidders: Bidder[],
  limit = 4
): AwardRow[] {
  return awardRows(awards, lots, auctions, bidders).slice(0, limit)
}

// ---- Meus lances --------------------------------------------------------

export interface MyLotRow {
  lot: Lot
  group: MyBidGroup
  /** Maior lance do participante nesse lote. */
  myBid: Bid
  /** Maior lance válido do lote (pode ser de outro participante). */
  leading: Bid
}

/**
 * Classifica os lotes em que o participante deu lance comparando o lance dele
 * com o maior lance de cada lote: ganhando, coberto ou arrematado.
 */
export function myLots(lots: Lot[], bids: Bid[], bidderId: number): MyLotRow[] {
  const lotIds = [...new Set(bids.filter((b) => b.bidderId === bidderId && !b.canceled).map((b) => b.lotId))]

  return lotIds
    .map((lotId) => {
      const lot = lotById(lots, lotId)
      const leading = topBid(bids, lotId)
      const myBid = bidsOfLot(bids, lotId).find((b) => b.bidderId === bidderId)
      if (!lot || !leading || !myBid) return null

      const winning = leading.bidderId === bidderId
      const group: MyBidGroup =
        lot.status === 'arrematado' && winning ? 'arrematado' : winning ? 'ganhando' : 'coberto'
      return { lot, group, myBid, leading }
    })
    .filter((row): row is MyLotRow => row !== null)
    .sort((a, b) => a.lot.closesAt.localeCompare(b.lot.closesAt))
}

export function myLotsByGroup(rows: MyLotRow[], group: MyBidGroup): MyLotRow[] {
  return rows.filter((r) => r.group === group)
}

// ---- Indicadores da área do leiloeiro -----------------------------------

export function openLotCount(lots: Lot[], auctions: Auction[]): number {
  return liveLots(lots, auctions).length
}

export function bidsToday(bids: Bid[], now = Date.now()): number {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const from = start.getTime()
  return bids.filter((b) => !b.canceled && new Date(b.at).getTime() >= from).length
}

/** Valor em disputa: soma do preço atual dos lotes ainda abertos. */
export function valueInDispute(lots: Lot[], auctions: Auction[], bids: Bid[]): number {
  return liveLots(lots, auctions).reduce((sum, lot) => sum + currentPrice(lot, bids), 0)
}

/** Taxa de arremate entre os lotes já encerrados (0..1). */
export function sellThroughRate(lots: Lot[]): number {
  const finished = lots.filter((l) => l.status === 'arrematado' || l.status === 'sem-lance')
  if (!finished.length) return 0
  return finished.filter((l) => l.status === 'arrematado').length / finished.length
}

/** Série de lances por dia nos últimos `days` dias. */
export function bidsByDay(bids: Bid[], days = 14, now = Date.now()): SeriesPoint[] {
  const out: SeriesPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86_400_000)
    day.setHours(0, 0, 0, 0)
    const from = day.getTime()
    const to = from + 86_400_000
    const value = bids.filter((b) => {
      if (b.canceled) return false
      const t = new Date(b.at).getTime()
      return t >= from && t < to
    }).length
    out.push({ label: day.toISOString().slice(0, 10), value })
  }
  return out
}

/** Lotes com mais lances, para o ranking do painel. */
export function hottestLots(lots: Lot[], bids: Bid[], limit = 5): Lot[] {
  return [...lots].sort((a, b) => bidCount(bids, b.id) - bidCount(bids, a.id)).slice(0, limit)
}

/** Lances mais recentes de todos os lotes. */
export function recentBids(bids: Bid[], limit = 8): Bid[] {
  return bids
    .filter((b) => !b.canceled)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)
}

// ---- Cronômetro ---------------------------------------------------------

export interface TimeLeft {
  total: number
  days: number
  hours: number
  minutes: number
  seconds: number
  /** Menos de uma hora — a caixa de lance fica vermelha. */
  urgent: boolean
  expired: boolean
}

/** Tempo restante até `iso`, calculado a partir do relógio da página. */
export function timeLeft(iso: string, now: number): TimeLeft {
  const total = Math.max(0, new Date(iso).getTime() - now)
  const seconds = Math.floor(total / 1000) % 60
  const minutes = Math.floor(total / 60_000) % 60
  const hours = Math.floor(total / 3_600_000) % 24
  const days = Math.floor(total / 86_400_000)
  return { total, days, hours, minutes, seconds, urgent: total > 0 && total < 3_600_000, expired: total === 0 }
}

/** Slug simples, usado ao criar pregões e lotes na área do leiloeiro. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
