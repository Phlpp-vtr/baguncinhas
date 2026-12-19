import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { bridge } from '../background/bridge';
import { DataService } from '../background/data.service';
import { CraftDataService } from '../craft/craft-data.service';
import { I18n, TPipe } from '../i18n/i18n';
import { LevelService } from '../leveling/level.service';
import { CharacterService } from '../my-character/character.service';
import { IconComponent } from '../ui/icon.component';
import { SelectComponent, type SelectOption } from '../ui/select.component';
import {
  CLASS_PROFILES,
  pickBases,
  slugsFor,
  type CraftBase,
  type Group,
  type PickedBase,
} from './build-bases';
import { LootfilterState } from './lootfilter.state';

const DEFAULT_LEVEL = 80;
const GROUPS: Group[] = ['damage', 'defence', 'jewellery'];

@Component({
  selector: 'app-lootfilter-build',
  imports: [TPipe, IconComponent, FormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-bases.component.html',
  styleUrl: './build-bases.component.scss',
})
export class LootfilterBuildComponent {
  private readonly craft = inject(CraftDataService);
  private readonly character = inject(CharacterService);
  private readonly levels = inject(LevelService);
  private readonly data = inject(DataService);
  private readonly i18n = inject(I18n);
  private readonly state = inject(LootfilterState);

  // What is saved in the app (and written on Apply).
  private readonly saved = resource({ loader: () => bridge.lootfilter.highlight() });
  private readonly savedHl = computed(() => {
    const v = this.saved.hasValue() ? this.saved.value() : null;
    return v && !('error' in v) ? v : null;
  });

  // Saved class first, then the imported character's class.
  protected readonly cls = linkedSignal(() => {
    const fromSaved = this.savedHl()?.cls ?? '';
    if (CLASS_PROFILES[fromSaved]) return fromSaved;
    const mine = this.character.info()?.className ?? '';
    return CLASS_PROFILES[mine] ? mine : '';
  });
  protected readonly level = linkedSignal(
    () => this.levels.charLevel() || this.character.info()?.level || DEFAULT_LEVEL,
  );
  protected readonly enabled = linkedSignal(() => this.savedHl()?.enabled ?? true);
  // Bases the player switched off in the list.
  protected readonly off = signal<ReadonlySet<string>>(new Set());
  protected readonly saving = signal(false);

  protected readonly classOptions = computed<SelectOption[]>(() =>
    Object.keys(CLASS_PROFILES).map((c) => ({ value: c, label: this.data.gameName(c, 'classes') })),
  );

  private readonly files = resource({
    params: () => (this.cls() ? { cls: this.cls() } : undefined),
    loader: async ({ params }): Promise<Record<string, CraftBase[]>> => {
      const out: Record<string, CraftBase[]> = {};
      await Promise.all(
        slugsFor(params.cls).map(async (slug) => {
          try {
            out[slug] =
              ((await this.craft.loadClass(slug)) as unknown as { bases: CraftBase[] }).bases ?? [];
          } catch {
            out[slug] = [];
          }
        }),
      );
      return out;
    },
  });
  protected readonly loading = computed(() => this.files.isLoading());

  protected readonly picks = computed(() => {
    const files = this.files.hasValue() ? this.files.value() : null;
    return files && this.cls() ? pickBases(this.cls(), Number(this.level()), files) : [];
  });
  protected readonly groups = computed(() =>
    GROUPS.map((g) => ({ group: g, bases: this.picks().filter((b) => b.group === g) })).filter(
      (g) => g.bases.length,
    ),
  );
  protected readonly chosen = computed(() => this.picks().filter((b) => !this.off().has(b.name)));

  protected label(b: PickedBase): string {
    return this.i18n.lang() === 'en' ? b.name : b.pt;
  }

  protected why(b: PickedBase): string {
    const [kind, ...rest] = b.why.split(':');
    const value = rest.join(':');
    if (kind === 'life') return this.i18n.t('lf.build.why.life');
    return this.i18n.t('lf.build.why.' + kind, { v: value });
  }

  protected pickClass(c: string): void {
    this.cls.set(c);
    this.off.set(new Set());
  }

  protected toggle(name: string): void {
    const next = new Set(this.off());
    if (next.has(name)) next.delete(name);
    else next.add(name);
    this.off.set(next);
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      const res = await bridge.lootfilter.setHighlight({
        enabled: this.enabled() && this.chosen().length > 0,
        cls: this.cls(),
        bases: this.chosen().map((b) => b.name),
      });
      if ('error' in res) {
        this.state.say(this.i18n.t('lf.build.failed'));
        return;
      }
      this.saved.set(res);
      this.state.say(this.i18n.t(res.enabled ? 'lf.build.saved' : 'lf.build.savedOff'));
      await this.state.refresh();
    } catch {
      this.state.say(this.i18n.t('lf.build.failed'));
    } finally {
      this.saving.set(false);
    }
  }
}
