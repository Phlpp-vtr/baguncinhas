import { Injectable, computed, signal } from '@angular/core';
import { bridge, UpdateStatus } from './bridge';

@Injectable({ providedIn: 'root' })
export class UpdateService {
  readonly status = signal<UpdateStatus | null>(null);
  // Version whose corner notice was closed; it comes back for a newer version or on the next launch.
  private readonly closedFor = signal('');
  /** Status for the corner notice, or null when there is nothing to offer (none, dev build, closed). */
  readonly notice = computed(() => {
    const s = this.status();
    if (!s || s.kind === 'dev' || !s.latest) return null;
    const busy = s.state === 'downloading' || s.state === 'installing';
    if (!busy && s.state !== 'available' && s.state !== 'error') return null;
    if (!busy && this.closedFor() === s.latest) return null;
    return s;
  });
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    bridge.update.onStatus((s) => this.status.set(s));
    void bridge.update.get().then((s) => s && this.status.set(s));
  }

  async check(): Promise<void> {
    this.status.set(await bridge.update.check());
  }

  install(): void {
    void bridge.update.install();
  }

  closeNotice(): void {
    this.closedFor.set(this.status()?.latest ?? '');
  }
}
