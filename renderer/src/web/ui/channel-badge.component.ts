import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ChannelService, DISCORD_URL } from '../background/channel.service';
import { DISCORD_PATH } from './brand-paths';
import { TPipe } from '../i18n/i18n';

@Component({
  selector: 'app-channel-badge',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './channel-badge.component.html',
  styleUrl: './channel-badge.component.scss',
})
export class ChannelBadgeComponent {
  protected ch = inject(ChannelService);
  protected readonly discordPath = DISCORD_PATH;
  protected readonly discordUrl = DISCORD_URL;
}
