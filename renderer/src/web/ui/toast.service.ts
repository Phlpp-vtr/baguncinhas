import { Injectable, signal } from '@angular/core';

export type ToastKind = 'ok' | 'info' | 'err';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly title: string;
  readonly detail?: string;
}

// Errors stay longer: they usually ask the player to do something.
const DURATION_MS: Record<ToastKind, number> = { ok: 3200, info: 4200, err: 6500 };
const MAX_VISIBLE = 3;

/** One stack of short messages for the whole app (bottom right of the main window). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly list = signal<readonly Toast[]>([]);
  readonly toasts = this.list.asReadonly();
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  ok(title: string, detail?: string): void {
    this.show('ok', title, detail);
  }

  info(title: string, detail?: string): void {
    this.show('info', title, detail);
  }

  err(title: string, detail?: string): void {
    this.show('err', title, detail);
  }

  show(kind: ToastKind, title: string, detail?: string): void {
    const text = title.trim();
    if (!text) return;
    // The same message again only restarts its time, so repeated clicks don't pile up.
    const same = this.list().find(
      (t) => t.kind === kind && t.title === text && t.detail === detail,
    );
    if (same) {
      this.schedule(same.id, kind);
      return;
    }
    const toast: Toast = { id: this.nextId++, kind, title: text, detail };
    const kept = this.list().slice(-(MAX_VISIBLE - 1));
    for (const dropped of this.list().filter((t) => !kept.includes(t))) this.clearTimer(dropped.id);
    this.list.set([...kept, toast]);
    this.schedule(toast.id, kind);
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.list.update((all) => all.filter((t) => t.id !== id));
  }

  private schedule(id: number, kind: ToastKind): void {
    this.clearTimer(id);
    this.timers.set(
      id,
      setTimeout(() => this.dismiss(id), DURATION_MS[kind]),
    );
  }

  private clearTimer(id: number): void {
    const timer = this.timers.get(id);
    if (timer) clearTimeout(timer);
    this.timers.delete(id);
  }
}
