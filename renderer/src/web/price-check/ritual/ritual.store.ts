import { Injectable, signal } from '@angular/core';
import { type RitualEntry, ritualKey, ritualName, withEntry, withoutEntry } from './ritual-rank';

const ON_KEY = 'bagun.ritual.on';

/** Lives as long as the price window: the list is for the Ritual window open right now. */
@Injectable({ providedIn: 'root' })
export class RitualStore {
  readonly on = signal(readOn());
  readonly entries = signal<RitualEntry[]>([]);
  // Key of the item in the price window now, marked in the list.
  readonly currentKey = signal('');

  toggle(): void {
    const next = !this.on();
    this.on.set(next);
    try {
      localStorage.setItem(ON_KEY, next ? '1' : '0');
    } catch {
      // Without storage the mode simply starts off next time.
    }
  }

  record(
    item: { itemClass: string; rarity: string; name: string; base: string },
    div: number | null,
  ): void {
    const key = ritualKey(item);
    this.currentKey.set(key);
    if (!this.on() || div === null) return;
    this.entries.update((list) =>
      withEntry(list, { key, name: ritualName(item), div, at: Date.now() }),
    );
  }

  remove(key: string): void {
    this.entries.update((list) => withoutEntry(list, key));
  }

  clear(): void {
    this.entries.set([]);
  }
}

function readOn(): boolean {
  try {
    return localStorage.getItem(ON_KEY) === '1';
  } catch {
    return false;
  }
}
