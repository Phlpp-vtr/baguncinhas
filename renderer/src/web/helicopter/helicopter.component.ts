import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { bridge, type HelicopterInfo, type HelicopterStatus } from '../background/bridge';
import { I18n } from '../i18n/i18n';
import { IconComponent } from '../ui/icon.component';
import { ToastService } from '../ui/toast.service';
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
  private readonly toast = inject(ToastService);
  protected readonly tx = computed(() => helicopterText(this.i18n.lang()));
  protected readonly accepted = consent.asReadonly();
  protected readonly status = signal<HelicopterStatus>({
    state: 'missing',
    installed: null,
    running: false,
  });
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
    const [checked, info] = await Promise.all([
      bridge.helicopter.check(),
      bridge.helicopter.info(),
    ]);
    this.status.set(checked);
    this.info.set(info);
  }

  protected accept(): void {
    consent.set(true);
    this.toast.info(this.i18n.t('toast.heli.unlocked'));
    void this.load();
  }

  protected decline(): void {
    void this.router.navigateByUrl('/campanha');
  }

  protected review(): void {
    consent.set(false);
  }

  protected async install(): Promise<void> {
    const s = await bridge.helicopter.install();
    this.status.set(s);
    if (s.state === 'ready' && !s.error) {
      this.toast.ok(this.i18n.t('toast.heli.ready', { v: s.installed ?? '' }), this.i18n.t('toast.heli.ready.detail'));
    } else {
      this.toast.err(this.i18n.t('toast.heli.failed'), s.error);
    }
  }

  protected async launch(): Promise<void> {
    const s = await bridge.helicopter.launch();
    this.status.set(s);
    if (s.running && !s.error) {
      this.toast.ok(this.i18n.t('toast.heli.opened'), this.i18n.t('toast.heli.opened.detail'));
    } else {
      this.toast.err(this.i18n.t('toast.heli.openFailed'), s.error);
    }
    this.info.set(await bridge.helicopter.info());
  }

  protected async openFolder(which: 'logs' | 'backups'): Promise<void> {
    if (!(await bridge.helicopter.openFolder(which))) this.toast.err(this.i18n.t('toast.folderFailed'));
  }

  protected async showGameFile(file: string): Promise<void> {
    if (!(await bridge.helicopter.showGameFile(file))) this.toast.err(this.i18n.t('toast.folderFailed'));
  }
}
