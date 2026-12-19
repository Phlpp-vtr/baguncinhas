import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DISCORD_URL } from '../background/channel.service';
import { TPipe } from '../i18n/i18n';
import { DISCORD_PATH } from '../ui/brand-paths';
import { EmblemComponent } from '../ui/emblem.component';
import { IconComponent } from '../ui/icon.component';
import { SettingsState } from './settings.state';

@Component({
  selector: 'app-settings-community',
  imports: [TPipe, IconComponent, EmblemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  templateUrl: './settings-community.component.html',
  styleUrl: './settings-sections.scss',
})
export class SettingsCommunityComponent {
  protected readonly state = inject(SettingsState);
  protected readonly discordUrl = DISCORD_URL;
  protected readonly discordPath = DISCORD_PATH;

  protected open(url: string): void {
    if (url) this.state.openUrl(url);
  }
}
