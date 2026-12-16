import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PublicationSummary } from '@shadergrove/shared/publication';
import { I18n } from '../i18n/i18n';
import { CommunityList } from './community-list';

const summary = (id: string): PublicationSummary => ({
  id,
  title: id,
  description: '',
  authorLabel: 'Alice A.',
  license: 'CC-BY-4.0',
  revision: 1,
  publishedAt: '2026-09-30T10:00:00.000Z',
  updatedAt: '2026-09-30T10:00:00.000Z',
  hasThumbnail: false,
});

@Component({ template: '' })
class Blank {}

function mount() {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([{ path: '**', component: Blank }]),
      { provide: I18n, useValue: { t: (key: string) => key, locale: signal('en') } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(CommunityList);
  fixture.detectChanges();
  return { http, fixture };
}

const requests = (http: HttpTestingController) =>
  http.match((request) => request.url === '/api/publications');

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let pass = 0; pass < 2; pass += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

const root = (fixture: ComponentFixture<unknown>) => fixture.nativeElement as HTMLElement;
const links = (fixture: ComponentFixture<unknown>) =>
  [...root(fixture).querySelectorAll('a.row')].map((row) => row.getAttribute('href'));

function press(fixture: ComponentFixture<unknown>, label: string): void {
  const button = [...root(fixture).querySelectorAll('button')].find((entry) =>
    entry.textContent?.includes(label),
  );
  if (!button) throw new Error(`no button "${label}"`);
  button.click();
}

afterEach(() => {
  vi.useRealTimers();
  TestBed.resetTestingModule();
});

describe('CommunityList', () => {
  it('lists public shaders as links to their pages, a page at a time', async () => {
    const { http, fixture } = mount();
    requests(http)[0].flush({ publications: [summary('a1'), summary('a2')], nextCursor: 'c2' });
    await settle(fixture);
    expect(links(fixture)).toEqual(['/explore/a1', '/explore/a2']);

    press(fixture, 'explore.loadMore');
    const [more] = requests(http);
    expect(more.request.params.get('cursor')).toBe('c2');
    more.flush({ publications: [summary('a3')], nextCursor: null });
    await settle(fixture);
    expect(links(fixture)).toEqual(['/explore/a1', '/explore/a2', '/explore/a3']);
    expect(root(fixture).textContent).not.toContain('explore.loadMore');
  });

  it('searches once typing pauses, and never shows the answer to an older search', async () => {
    const { http, fixture } = mount();
    const [first] = requests(http);
    vi.useFakeTimers();
    const box = root(fixture).querySelector('input') as HTMLInputElement;
    box.value = '  bloom ';
    box.dispatchEvent(new Event('input'));
    expect(requests(http)).toHaveLength(0);
    vi.advanceTimersByTime(300);
    vi.useRealTimers();

    const [searched] = requests(http);
    expect(searched.request.params.get('search')).toBe('bloom');
    first.flush({ publications: [summary('stale')], nextCursor: null });
    searched.flush({ publications: [], nextCursor: null });
    await settle(fixture);
    expect(links(fixture)).toEqual([]);
    expect(root(fixture).textContent).toContain('explore.noMatch');
  });

  it('keeps what was listed when a later page fails, and retries that page', async () => {
    const { http, fixture } = mount();
    requests(http)[0].flush({ publications: [summary('a1')], nextCursor: 'c2' });
    await settle(fixture);
    press(fixture, 'explore.loadMore');
    requests(http)[0].error(new ProgressEvent('error'));
    await settle(fixture);
    expect(root(fixture).textContent).toContain('explore.loadError');
    expect(links(fixture)).toEqual(['/explore/a1']);

    press(fixture, 'explore.retry');
    const [retried] = requests(http);
    expect(retried.request.params.get('cursor')).toBe('c2');
  });
});
