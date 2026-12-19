import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { bridge, type HelicopterInfo, type HelicopterStatus } from '../background/bridge';
import { I18n } from '../i18n/i18n';
import { IconComponent } from '../ui/icon.component';
import { helicopterText, type PatchKind } from './helicopter-content';

// The rules warning is answered once per app session: every new session asks again.
const consent = signal(false);

type Filter = PatchKind | 'all';

@Component({
  selector: 'app-helicopter',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './helicopter.component.html',
  styleUrl: './helicopter.component.scss',
})
export class HelicopterComponent {
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  protected readonly tx = computed(() => helicopterText(this.i18n.lang()));
  protected readonly accepted = consent.asReadonly();
  protected readonly status = signal<HelicopterStatus>({ state: 'missing', installed: null, running: false });
  protected readonly info = signal<HelicopterInfo | null>(null);
  protected readonly filter = signal<Filter>('all');
  protected readonly showNotes = signal(false);

  protected readonly patches = computed(() => {
    const f = this.filter();
    return this.tx().patches.filter((p) => f === 'all' || p.kind === f);
  });
  protected readonly busy = computed(() => this.status().state === 'downloading');
  protected readonly outdated = computed(() => {
    const s = this.status();
    return !!s.installed && !!s.latest && s.installed !== s.latest;
  });
  protected readonly percent = computed(() => Math.round((this.status().progress ?? 0) * 100));

  constructor() {
    const off = bridge.helicopter.onStatus((s) => this.status.set(s));
    inject(DestroyRef).onDestroy(off);
    if (consent()) void this.load();
  }

  private async load(): Promise<void> {
    this.status.set(await bridge.helicopter.get());
    const [checked, info] = await Promise.all([bridge.helicopter.check(), bridge.helicopter.info()]);
    this.status.set(checked);
    this.info.set(info);
  }

  protected accept(): void {
    consent.set(true);
    void this.load();
  }

  protected decline(): void {
    void this.router.navigateByUrl('/campanha');
  }

  protected review(): void {
    consent.set(false);
  }

  protected async install(): Promise<void> {
    this.status.set(await bridge.helicopter.install());
  }

  protected async launch(): Promise<void> {
    this.status.set(await bridge.helicopter.launch());
    this.info.set(await bridge.helicopter.info());
  }

  protected openFolder(which: 'logs' | 'backups'): void {
    void bridge.helicopter.openFolder(which);
  }

  protected showGameFile(file: string): void {
    void bridge.helicopter.showGameFile(file);
  }
}
