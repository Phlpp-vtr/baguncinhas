import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UpdateService } from '../background/update.service';
import { TPipe } from '../i18n/i18n';
import { ToastService } from './toast.service';

/** Shows the app-wide toasts. Errors are announced at once, the rest politely. */
@Component({
  selector: 'app-toast-stack',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" aria-live="polite">
      @if (updates.notice(); as up) {
        <div class="toast update" role="status">
          <span class="dot" aria-hidden="true"></span>
          <div class="text">
            <strong>{{ 'update.available' | t: { v: up.latest ?? '' } }}</strong>
            @switch (up.state) {
              @case ('downloading') {
                <span>{{ 'update.downloading' | t: { p: ((up.progress ?? 0) * 100).toFixed(0) } }}</span>
              }
              @case ('installing') {
                <span>{{ 'update.installing' | t }}</span>
              }
              @case ('error') {
                <span>{{ up.error }}</span>
              }
            }
          </div>
          @if (up.state === 'available' || up.state === 'error') {
            <button type="button" class="act" (click)="updates.install()">{{ 'update.install' | t }}</button>
            <button type="button" class="close" [attr.aria-label]="'toast.close' | t" (click)="updates.closeNotice()">×</button>
          }
        </div>
      }
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [class]="t.kind" [attr.role]="t.kind === 'err' ? 'alert' : 'status'">
          <span class="dot" aria-hidden="true"></span>
          <div class="text">
            <strong>{{ t.title }}</strong>
            @if (t.detail) {
              <span>{{ t.detail }}</span>
            }
          </div>
          <button type="button" class="close" [attr.aria-label]="'toast.close' | t" (click)="toasts.dismiss(t.id)">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed; right: 20px; bottom: 20px; z-index: 1000;
      display: flex; flex-direction: column; gap: 10px;
      width: min(360px, calc(100vw - 40px)); pointer-events: none;
    }
    .toast {
      pointer-events: auto; display: flex; align-items: flex-start; gap: 12px;
      padding: 11px 12px 11px 20px; border-radius: 22px;
      color: var(--text, #f0e6d8);
      background: rgba(22, 18, 14, .78);
      backdrop-filter: blur(22px) saturate(170%);
      border: 1px solid rgba(241, 201, 122, .22);
      box-shadow: inset 0 1px 0 rgba(255, 236, 200, .28), 0 20px 44px rgba(0, 0, 0, .55);
      animation: in .22s ease-out;
    }
    .dot { flex: none; width: 9px; height: 9px; margin-top: 6px; border-radius: 50%; background: #f1c97a; box-shadow: 0 0 10px #f1c97a; }
    .ok .dot { background: #7fe08a; box-shadow: 0 0 10px #7fe08a; }
    .err { border-color: rgba(255, 120, 100, .45); }
    .err .dot { background: #ff7a64; box-shadow: 0 0 10px #ff7a64; }
    .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .text span { font-size: 13px; color: var(--text-2, #cdbfae); overflow-wrap: anywhere; }
    .close {
      flex: none; border: 0; background: none; color: inherit; opacity: .6;
      font-size: 18px; line-height: 1; padding: 2px 6px; cursor: pointer; border-radius: 6px;
    }
    .close:hover, .close:focus-visible { opacity: 1; background: rgba(255, 255, 255, .08); }
    .update { align-items: center; border-color: rgba(224, 172, 88, .6); }
    .update .dot { margin-top: 0; }
    .act {
      flex: none; border: 0; border-radius: 999px; padding: 6px 12px; cursor: pointer;
      background: #e0ac58; color: #2a1a05; font: inherit; font-size: 13px; font-weight: 600;
    }
    .act:hover, .act:focus-visible { background: #f1c97a; }
    @keyframes in { from { opacity: 0; transform: translateY(8px); } }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
  `,
})
export class ToastStackComponent {
  protected readonly toasts = inject(ToastService);
  protected readonly updates = inject(UpdateService);
}
