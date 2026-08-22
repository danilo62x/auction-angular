import { Injectable, effect, signal } from '@angular/core';
import { seedData } from '../data/mock';
import { commissionOf, minimumBid, slugify, topBid } from '../data/query';
import type {
  Auction,
  Auctioneer,
  AutoBid,
  Award,
  Bid,
  BidResult,
  Bidder,
  Category,
  Lot,
  PaymentStatus,
} from '../data/types';

const STORAGE_KEY = 'au-data';

/**
 * A semente é criada com datas relativas a "agora". Se a demonstração ficar
 * guardada no navegador por muito tempo, todos os lotes já estariam vencidos —
 * por isso a base é refeita depois de algumas horas.
 */
const SEED_TTL_MS = 4 * 3_600_000;

const nextId = (list: { id: number }[]) => (list.length ? Math.max(...list.map((i) => i.id)) + 1 : 1);

export interface PlaceBidInput {
  lotId: number;
  bidderId: number;
  amount: number;
  /** Teto do lance automático; o robô cobre até esse valor. */
  maxAmount?: number | null;
}

interface Persisted {
  categories: Category[];
  auctioneers: Auctioneer[];
  auctions: Auction[];
  lots: Lot[];
  bids: Bid[];
  autoBids: AutoBid[];
  bidders: Bidder[];
  awards: Award[];
  seededAt: number;
}

function load(): Persisted {
  const fresh = seedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = (parsed.state ?? parsed) as Partial<Persisted>;
      // Semente antiga = cronômetros todos vencidos: melhor recomeçar.
      if (s.seededAt && Date.now() - s.seededAt <= SEED_TTL_MS) {
        return { ...fresh, ...s } as Persisted;
      }
    }
  } catch {}
  return fresh;
}

/**
 * Robô de lance automático: enquanto houver um teto de outro participante acima
 * do lance atual, ele cobre pelo incremento mínimo.
 */
function runAutoBids(lot: Lot, bids: Bid[], autoBids: AutoBid[]): { bids: Bid[]; created: Bid[] } {
  const created: Bid[] = [];
  let list = bids;
  let id = nextId(list);

  for (let guard = 0; guard < 12; guard++) {
    const top = topBid(list, lot.id);
    if (!top) break;

    const candidate = autoBids
      .filter(
        (a) => a.lotId === lot.id && a.bidderId !== top.bidderId && a.maxAmount >= top.amount + lot.increment
      )
      .sort((a, b) => b.maxAmount - a.maxAmount)[0];
    if (!candidate) break;

    const amount = Math.min(candidate.maxAmount, top.amount + lot.increment);
    const bid: Bid = {
      id: id++,
      lotId: lot.id,
      bidderId: candidate.bidderId,
      amount,
      at: new Date(Date.now() + (created.length + 1) * 1000).toISOString(),
      auto: true,
      canceled: false,
    };
    list = [...list, bid];
    created.push(bid);
  }

  return { bids: list, created };
}

/** Resultado do encerramento de um lote a partir dos lances válidos. */
function settleLot(lot: Lot, bids: Bid[], auction: Auction, at: string): { lot: Lot; award: Award | null } {
  const top = topBid(bids, lot.id);

  // Sem lance, ou reserva não atingida: o lote encerra sem venda. O valor da
  // reserva nunca é revelado ao participante.
  if (!top || (lot.reservePrice !== null && top.amount < lot.reservePrice)) {
    return { lot: { ...lot, status: 'sem-lance' }, award: null };
  }

  return {
    lot: { ...lot, status: 'arrematado' },
    award: {
      lotId: lot.id,
      bidderId: top.bidderId,
      amount: top.amount,
      at,
      commission: commissionOf(top.amount, auction.commissionPercent),
      payment: 'pendente',
      paidAt: null,
    },
  };
}

/**
 * Domínio dos leilões: pregões, lotes, lances, participantes e arremates, com
 * CRUD, dar lance, cancelar lance e encerramento. Persistido em `au-data`.
 */
@Injectable({ providedIn: 'root' })
export class AuctionService {
  private initial = load();

  readonly categories = signal<Category[]>(this.initial.categories);
  readonly auctioneers = signal<Auctioneer[]>(this.initial.auctioneers);
  readonly auctions = signal<Auction[]>(this.initial.auctions);
  readonly lots = signal<Lot[]>(this.initial.lots);
  readonly bids = signal<Bid[]>(this.initial.bids);
  readonly autoBids = signal<AutoBid[]>(this.initial.autoBids);
  readonly bidders = signal<Bidder[]>(this.initial.bidders);
  readonly awards = signal<Award[]>(this.initial.awards);
  readonly seededAt = signal(this.initial.seededAt);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            categories: this.categories(),
            auctioneers: this.auctioneers(),
            auctions: this.auctions(),
            lots: this.lots(),
            bids: this.bids(),
            autoBids: this.autoBids(),
            bidders: this.bidders(),
            awards: this.awards(),
            seededAt: this.seededAt(),
          })
        );
      } catch {}
    });
  }

  // ---- Pregões ------------------------------------------------------------

  saveAuction(patch: Partial<Auction> & { id?: number }): Auction {
    const list = this.auctions();
    if (patch.id) {
      const updated = list.map((a) => (a.id === patch.id ? { ...a, ...patch } : a));
      this.auctions.set(updated);
      return updated.find((a) => a.id === patch.id)!;
    }
    const id = nextId(list);
    const title = patch.title ?? 'Novo pregão';
    const created: Auction = {
      id,
      slug: patch.slug || slugify(title) || `pregao-${id}`,
      title,
      description: patch.description ?? '',
      notice: patch.notice ?? [],
      status: patch.status ?? 'agendado',
      opensAt: patch.opensAt ?? new Date().toISOString(),
      closesAt: patch.closesAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
      commissionPercent: patch.commissionPercent ?? 5,
      auctioneerId: patch.auctioneerId ?? this.auctioneers()[0]?.id ?? 1,
      categoryIds: patch.categoryIds ?? [],
      paymentTerms: patch.paymentTerms ?? [],
      location: patch.location ?? '',
      coverSeed: patch.coverSeed || `pregao-${slugify(title)}`,
    };
    this.auctions.set([...list, created]);
    return created;
  }

  removeAuction(id: number) {
    const lotIds = this.lots()
      .filter((l) => l.auctionId === id)
      .map((l) => l.id);
    this.auctions.set(this.auctions().filter((a) => a.id !== id));
    this.lots.set(this.lots().filter((l) => l.auctionId !== id));
    this.bids.set(this.bids().filter((b) => !lotIds.includes(b.lotId)));
    this.autoBids.set(this.autoBids().filter((a) => !lotIds.includes(a.lotId)));
    this.awards.set(this.awards().filter((a) => !lotIds.includes(a.lotId)));
  }

  // ---- Lotes --------------------------------------------------------------

  saveLot(patch: Partial<Lot> & { id?: number }): Lot {
    const list = this.lots();
    if (patch.id) {
      const updated = list.map((l) => (l.id === patch.id ? { ...l, ...patch } : l));
      this.lots.set(updated);
      return updated.find((l) => l.id === patch.id)!;
    }
    const title = patch.title ?? 'Novo lote';
    const auctionId = patch.auctionId ?? this.auctions()[0]?.id ?? 1;
    const siblings = list.filter((l) => l.auctionId === auctionId);
    const id = nextId(list);
    const created: Lot = {
      id,
      slug: patch.slug || slugify(title) || `lote-${id}`,
      auctionId,
      number: patch.number ?? siblings.length + 1,
      title,
      description: patch.description ?? '',
      report: patch.report ?? '',
      categoryId: patch.categoryId ?? this.categories()[0]?.id ?? 1,
      seeds: patch.seeds ?? [`lote-${slugify(title)}`],
      startPrice: patch.startPrice ?? 1000,
      increment: patch.increment ?? 100,
      reservePrice: patch.reservePrice ?? null,
      closesAt:
        patch.closesAt ??
        this.auctions().find((a) => a.id === auctionId)?.closesAt ??
        new Date(Date.now() + 7 * 86_400_000).toISOString(),
      status: patch.status ?? 'aberto',
      views: patch.views ?? 0,
      watchers: patch.watchers ?? 0,
    };
    this.lots.set([...list, created]);
    return created;
  }

  removeLot(id: number) {
    this.lots.set(this.lots().filter((l) => l.id !== id));
    this.bids.set(this.bids().filter((b) => b.lotId !== id));
    this.autoBids.set(this.autoBids().filter((a) => a.lotId !== id));
    this.awards.set(this.awards().filter((a) => a.lotId !== id));
  }

  // ---- Lances -------------------------------------------------------------

  placeBid({ lotId, bidderId, amount, maxAmount = null }: PlaceBidInput): BidResult {
    const lot = this.lots().find((l) => l.id === lotId);
    if (!lot) return { ok: false, error: 'closed' };

    const auction = this.auctions().find((a) => a.id === lot.auctionId);
    if (!auction) return { ok: false, error: 'closed' };

    const closed =
      lot.status !== 'aberto' ||
      auction.status !== 'aberto' ||
      new Date(lot.closesAt).getTime() <= Date.now();
    if (closed) return { ok: false, error: 'closed' };

    const bidder = this.bidders().find((b) => b.id === bidderId);
    if (bidder?.blocked) return { ok: false, error: 'blocked' };
    if (bidder && !bidder.auctionIds.includes(auction.id)) return { ok: false, error: 'not-enabled' };

    // Regra central: o lance precisa alcançar o lance atual + incremento
    // (ou o preço inicial, quando o lote ainda não recebeu lance).
    const minimum = minimumBid(lot, this.bids());
    if (amount < minimum) return { ok: false, error: 'below-minimum', minimum };

    if (bidder?.limit != null && amount > bidder.limit) {
      return { ok: false, error: 'over-limit', limit: bidder.limit };
    }

    const bid: Bid = {
      id: nextId(this.bids()),
      lotId,
      bidderId,
      amount,
      at: new Date().toISOString(),
      auto: false,
      canceled: false,
    };

    let autoBids = this.autoBids();
    if (maxAmount != null && maxAmount >= amount) {
      const existing = autoBids.find((a) => a.lotId === lotId && a.bidderId === bidderId);
      autoBids = existing
        ? autoBids.map((a) => (a === existing ? { ...a, maxAmount } : a))
        : [
            ...autoBids,
            { id: nextId(autoBids), lotId, bidderId, maxAmount, createdAt: new Date().toISOString() },
          ];
    }

    const { bids, created } = runAutoBids(lot, [...this.bids(), bid], autoBids);
    this.bids.set(bids);
    this.autoBids.set(autoBids);
    return { ok: true, bid, autoBids: created };
  }

  cancelBid(bidId: number) {
    const target = this.bids().find((b) => b.id === bidId);
    if (!target || target.canceled) return;

    const bids = this.bids().map((b) => (b.id === bidId ? { ...b, canceled: true } : b));
    const lot = this.lots().find((l) => l.id === target.lotId);
    if (!lot) {
      this.bids.set(bids);
      return;
    }

    // Cancelar um lance recalcula o preço atual e, se o lote já estava
    // arrematado, também o arremate e o "ganhando".
    if (lot.status !== 'arrematado') {
      this.bids.set(bids);
      return;
    }

    const auction = this.auctions().find((a) => a.id === lot.auctionId)!;
    const settled = settleLot(lot, bids, auction, lot.closesAt);
    const previous = this.awards().find((a) => a.lotId === lot.id);

    this.bids.set(bids);
    this.lots.set(this.lots().map((l) => (l.id === lot.id ? settled.lot : l)));
    this.awards.set(
      settled.award
        ? this.awards().some((a) => a.lotId === lot.id)
          ? this.awards().map((a) =>
              a.lotId === lot.id
                ? {
                    ...settled.award!,
                    payment: previous?.payment ?? 'pendente',
                    paidAt: previous?.paidAt ?? null,
                  }
                : a
            )
          : [...this.awards(), settled.award]
        : this.awards().filter((a) => a.lotId !== lot.id)
    );
  }

  setAutoBid(lotId: number, bidderId: number, maxAmount: number | null) {
    const list = this.autoBids();
    if (maxAmount === null) {
      this.autoBids.set(list.filter((a) => !(a.lotId === lotId && a.bidderId === bidderId)));
      return;
    }
    const existing = list.find((a) => a.lotId === lotId && a.bidderId === bidderId);
    this.autoBids.set(
      existing
        ? list.map((a) => (a === existing ? { ...a, maxAmount } : a))
        : [...list, { id: nextId(list), lotId, bidderId, maxAmount, createdAt: new Date().toISOString() }]
    );
  }

  autoBidOf(lotId: number, bidderId: number): AutoBid | undefined {
    return this.autoBids().find((a) => a.lotId === lotId && a.bidderId === bidderId);
  }

  // ---- Encerramento -------------------------------------------------------

  closeLot(lotId: number) {
    const lot = this.lots().find((l) => l.id === lotId);
    if (!lot || lot.status !== 'aberto') return;
    const auction = this.auctions().find((a) => a.id === lot.auctionId)!;
    const settled = settleLot(lot, this.bids(), auction, new Date().toISOString());
    this.lots.set(this.lots().map((l) => (l.id === lotId ? settled.lot : l)));
    if (settled.award) {
      this.awards.set([...this.awards().filter((a) => a.lotId !== lotId), settled.award]);
    }
  }

  /** Encerra tudo que já venceu; devolve os ids dos lotes encerrados agora. */
  settleDue(now: number): number[] {
    const before = this.auctions();
    const closed: number[] = [];
    const at = new Date(now).toISOString();

    // 1) Pregões agendados que chegaram na hora de abrir.
    let auctions = before.map((a) =>
      a.status === 'agendado' && new Date(a.opensAt).getTime() <= now
        ? { ...a, status: 'aberto' as const }
        : a
    );

    // 2) Lotes vencidos de pregões abertos.
    const openAuctions = new Set(auctions.filter((a) => a.status === 'aberto').map((a) => a.id));
    const snapshot = this.lots();
    const bids = this.bids();
    let lots = snapshot;
    let awards = this.awards();

    for (const lot of snapshot) {
      if (lot.status !== 'aberto') continue;
      if (!openAuctions.has(lot.auctionId)) continue;
      if (new Date(lot.closesAt).getTime() > now) continue;

      const auction = auctions.find((a) => a.id === lot.auctionId)!;
      const settled = settleLot(lot, bids, auction, at);
      lots = lots.map((l) => (l.id === lot.id ? settled.lot : l));
      if (settled.award) awards = [...awards.filter((a) => a.lotId !== lot.id), settled.award];
      closed.push(lot.id);
    }

    // 3) Pregão cujo prazo terminou e não tem mais lote aberto.
    auctions = auctions.map((a) => {
      if (a.status !== 'aberto') return a;
      const stillOpen = lots.some((l) => l.auctionId === a.id && l.status === 'aberto');
      const finished = new Date(a.closesAt).getTime() <= now;
      return !stillOpen && finished ? { ...a, status: 'encerrado' as const } : a;
    });

    const auctionsChanged = auctions.some((a, i) => a.status !== before[i]?.status);
    if (!closed.length && !auctionsChanged) return [];

    this.lots.set(lots);
    this.awards.set(awards);
    this.auctions.set(auctions);
    return closed;
  }

  // ---- Participantes e arremates ------------------------------------------

  saveBidder(patch: Partial<Bidder> & { id?: number }): Bidder {
    const list = this.bidders();
    if (patch.id) {
      const updated = list.map((b) => (b.id === patch.id ? { ...b, ...patch } : b));
      this.bidders.set(updated);
      return updated.find((b) => b.id === patch.id)!;
    }
    const created: Bidder = {
      id: nextId(list),
      name: patch.name ?? 'Novo participante',
      email: patch.email ?? '',
      avatar: patch.avatar ?? '',
      document: patch.document ?? '',
      joinedAt: patch.joinedAt ?? new Date().toISOString(),
      limit: patch.limit ?? null,
      blocked: patch.blocked ?? false,
      auctionIds: patch.auctionIds ?? [],
    };
    this.bidders.set([...list, created]);
    return created;
  }

  toggleBlocked(id: number) {
    this.bidders.set(this.bidders().map((b) => (b.id === id ? { ...b, blocked: !b.blocked } : b)));
  }

  toggleEnrollment(bidderId: number, auctionId: number) {
    this.bidders.set(
      this.bidders().map((b) =>
        b.id === bidderId
          ? {
              ...b,
              auctionIds: b.auctionIds.includes(auctionId)
                ? b.auctionIds.filter((id) => id !== auctionId)
                : [...b.auctionIds, auctionId].sort((x, y) => x - y),
            }
          : b
      )
    );
  }

  setPayment(lotId: number, payment: PaymentStatus) {
    this.awards.set(
      this.awards().map((a) =>
        a.lotId === lotId
          ? { ...a, payment, paidAt: payment === 'pago' ? (a.paidAt ?? new Date().toISOString()) : null }
          : a
      )
    );
  }

  reset() {
    const fresh = seedData();
    this.categories.set(fresh.categories);
    this.auctioneers.set(fresh.auctioneers);
    this.auctions.set(fresh.auctions);
    this.lots.set(fresh.lots);
    this.bids.set(fresh.bids);
    this.autoBids.set(fresh.autoBids);
    this.bidders.set(fresh.bidders);
    this.awards.set(fresh.awards);
    this.seededAt.set(fresh.seededAt);
  }
}
