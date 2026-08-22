import { Injectable, effect, signal } from '@angular/core';

const STORAGE_KEY = 'au-watch';

interface Persisted {
  /** Lotes que o visitante acompanha. */
  watched: number[];
  /** Ids dos lances que o visitante deu nesta sessão. */
  myBidIds: number[];
}

function load(): Persisted {
  const fallback: Persisted = { watched: [3, 10, 16], myBidIds: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = parsed.state ?? parsed;
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class WatchService {
  private initial = load();

  readonly watched = signal<number[]>(this.initial.watched);
  readonly myBidIds = signal<number[]>(this.initial.myBidIds);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ watched: this.watched(), myBidIds: this.myBidIds() })
        );
      } catch {}
    });
  }

  toggleWatch(lotId: number) {
    this.watched.update((list) =>
      list.includes(lotId) ? list.filter((id) => id !== lotId) : [...list, lotId]
    );
  }

  isWatched(lotId: number) {
    return this.watched().includes(lotId);
  }

  rememberBid(bidId: number) {
    if (this.myBidIds().includes(bidId)) return;
    this.myBidIds.update((list) => [...list, bidId]);
  }

  isMine(bidId: number) {
    return this.myBidIds().includes(bidId);
  }

  clear() {
    this.watched.set([]);
    this.myBidIds.set([]);
  }
}
