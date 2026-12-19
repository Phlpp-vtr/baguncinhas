import { Injectable } from '@angular/core';
import { bridge } from './bridge';

// The project's own Discord invite. Empty = every Discord button stays hidden.
export const DISCORD_URL = 'https://discord.gg/gB4b8Ffp5b';
export const SUPPORT_URL = 'https://livepix.gg/zahduk';
export const GITHUB_URL = 'https://github.com/Phlpp-vtr/baguncinhas';
export const DOCS_URL = 'https://github.com/Phlpp-vtr/baguncinhas/wiki';

@Injectable({ providedIn: 'root' })
export class ChannelService {
  open(url: string): void {
    if (url) void bridge.files.openExternal(url);
  }
}
