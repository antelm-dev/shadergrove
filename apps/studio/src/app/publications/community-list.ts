import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';

import { PUBLICATION_LIMITS, type PublicationSummary } from '@shadergrove/shared/publication';
import { TranslatePipe } from '../i18n/translate.pipe';
import { ExploreBrowseState } from './explore-browse-state';
import { PublicationApi } from './publication-api';

/** How long typing pauses before the server is asked. */
const SEARCH_DELAY_MS = 300;

/**
 * The library's Community scope: public shaders, recently updated first, as
 * rows beside the editor. Opening one shows it read-only over the editor
 * (`/explore/:id`); the open shader and its draft stay where they were.
 *
 * Web only, like the rest of Explore: the library offers this scope only when
 * the server says public Explore exists, which the desktop never does.
 */
@Component({
  selector: 'app-community-list',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    RouterLink,
    TranslatePipe,
  ],
  template: `
    <div class="search-bar">
      <label class="search">
        <mat-icon aria-hidden="true">search</mat-icon>
        <input
          #search
          type="search"
          class="search-input"
          autocomplete="off"
          spellcheck="false"
          [maxLength]="searchLength"
          [placeholder]="'browser.communitySearch' | translate"
          [attr.aria-label]="'browser.communitySearch' | translate"
          [value]="query()"
          (input)="type(search.value)"
        />
      </label>
      <!-- The whole page: a grid of thumbnails, its order, and an address to share. -->
      <a
        matIconButton
        routerLink="/explore"
        [matTooltip]="'browser.communityPage' | translate"
        [attr.aria-label]="'browser.communityPage' | translate"
      >
        <mat-icon>open_in_full</mat-icon>
      </a>
    </div>

    <div class="scroll" [attr.aria-busy]="state() === 'loading'">
      @if (state() === 'error') {
        <p class="status" role="alert">
          {{ 'explore.loadError' | translate }}
          <button matButton="tonal" type="button" (click)="load(retryCursor)">
            {{ 'explore.retry' | translate }}
          </button>
        </p>
      } @else if (state() === 'ready' && items().length === 0) {
        <p class="status">{{ (query() ? 'explore.noMatch' : 'explore.empty') | translate }}</p>
      }
      @if (items().length) {
        <ul class="rows" [attr.aria-label]="'browser.community' | translate">
          @for (item of items(); track item.id) {
            <li>
              <a class="row" [routerLink]="['/explore', item.id]">
                @if (item.hasThumbnail) {
                  <img class="thumb" loading="lazy" alt="" [src]="api.thumbnailUrl(item)" />
                } @else {
                  <span class="thumb thumb-empty" aria-hidden="true">
                    <mat-icon>blur_on</mat-icon>
                  </span>
                }
                <span class="text">
                  <span class="title">{{ item.title }}</span>
                  <span class="meta">
                    {{ 'explore.by' | translate: { author: item.authorLabel } }} ·
                    {{ item.license }}
                  </span>
                </span>
              </a>
            </li>
          }
        </ul>
      }
      @if (state() === 'loading') {
        <mat-progress-bar mode="indeterminate" [attr.aria-label]="'explore.loading' | translate" />
      } @else if (state() === 'ready' && nextCursor(); as cursor) {
        <button matButton="tonal" type="button" class="more" (click)="load(cursor)">
          {{ 'explore.loadMore' | translate }}
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
    }

    .search-bar {
      display: flex;
      align-items: center;
      gap: 2px;
      margin: 0 4px 8px 10px;
    }

    .search {
      display: flex;
      flex: 1;
      align-items: center;
      gap: 6px;
      height: 28px;
      padding: 0 8px;
      border-radius: var(--mat-sys-corner-small);
      background: color-mix(in srgb, var(--mat-sys-on-surface) 7%, transparent);
      cursor: text;

      &:focus-within {
        box-shadow: inset 0 0 0 1px var(--mat-sys-primary);
      }

      mat-icon {
        width: 16px;
        height: 16px;
        color: var(--mat-sys-on-surface-variant);
        font-size: 16px;
      }
    }

    .search-input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--mat-sys-on-surface);
      font: var(--mat-sys-body-medium);
    }

    .scroll {
      flex: 1;
      min-height: 0;
      padding: 0 6px 8px;
      overflow-y: auto;
    }

    .rows {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 5px 8px;
      border-radius: var(--mat-sys-corner-small);
      color: var(--mat-sys-on-surface);
      text-decoration: none;

      &:hover {
        background: color-mix(in srgb, var(--mat-sys-on-surface) 7%, transparent);
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: -2px;
      }
    }

    .thumb {
      flex: 0 0 auto;
      width: 48px;
      height: 32px;
      border-radius: 4px;
      object-fit: cover;
      background: #0b0b0c;
    }

    .thumb-empty {
      display: grid;
      place-items: center;
      color: var(--mat-sys-on-surface-variant);
    }

    .text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .title,
    .meta {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .title {
      font: var(--mat-sys-body-medium);
    }

    .meta {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }

    .status {
      margin: 8px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }

    .more {
      display: block;
      margin: 8px auto 0;
    }
  `,
})
export class CommunityList {
  protected readonly api = inject(PublicationApi);
  private readonly browse = inject(ExploreBrowseState);

  protected readonly searchLength = PUBLICATION_LIMITS.searchLength;
  protected readonly query = signal('');
  protected readonly items = signal<readonly PublicationSummary[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  /** The page that failed, so "Try again" asks for that one rather than starting over. */
  protected retryCursor: string | null = null;

  /** Answers to an older search or page are dropped rather than shown. */
  private request = 0;
  private typing: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.typing));
    void this.load(null);
  }

  protected type(value: string): void {
    this.query.set(value);
    clearTimeout(this.typing);
    this.typing = setTimeout(() => void this.load(null), SEARCH_DELAY_MS);
  }

  protected async load(cursor: string | null): Promise<void> {
    const request = ++this.request;
    const query = this.browse.normalize(this.query());
    this.state.set('loading');
    try {
      const page = await this.api.list(query, cursor);
      if (request !== this.request) return;
      this.items.update((items) => (cursor ? [...items, ...page.publications] : page.publications));
      this.nextCursor.set(page.nextCursor);
      this.state.set('ready');
    } catch {
      if (request !== this.request) return;
      if (!cursor) this.items.set([]);
      this.retryCursor = cursor;
      this.state.set('error');
    }
  }
}
