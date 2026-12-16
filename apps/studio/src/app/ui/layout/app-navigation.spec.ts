import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { I18n } from '../../i18n/i18n';
import { ShaderStore } from '../../workspace/shader-store';
import { AppNavigation, AppNavigationLinks, sectionOf } from './app-navigation';

@Component({ template: '' })
class Blank {}

function setup() {
  const selectedId = signal<string | null>(null);
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([{ path: '**', component: Blank }]),
      { provide: ShaderStore, useValue: { selectedId } },
      { provide: I18n, useValue: { t: (key: string) => key } },
    ],
  });
  const router = TestBed.inject(Router);
  const nav = TestBed.inject(AppNavigation);
  const go = async (url: string) => {
    await router.navigateByUrl(url);
    TestBed.tick();
  };
  const href = (tree: ReturnType<Router['parseUrl']>) => router.serializeUrl(tree);
  return { router, nav, selectedId, go, href };
}

describe('sectionOf', () => {
  it('names the pages the routing coordinator treats as standalone', () => {
    expect(sectionOf('/explore')).toBe('explore');
    expect(sectionOf('/explore?q=a&sort=published')).toBe('explore');
    expect(sectionOf('/explore/abc')).toBe('explore');
    expect(sectionOf('/plugins?tab=installed&use=x')).toBe('plugins');
    expect(sectionOf('/admin/publications')).toBe('admin');
    expect(sectionOf('/desktop/connect?state=s&code_challenge=c')).toBe('connect');
  });

  it('leaves everything else to the editor', () => {
    for (const url of ['/', '/shaders/waves', '/explorer', '/pluginsx', '/desktop', '/x#explore']) {
      expect(sectionOf(url), url).toBe('editor');
    }
  });
});

describe('AppNavigation', () => {
  it('follows finished navigations, so the editor is shown until a page has arrived', async () => {
    const { nav, go } = setup();
    expect(nav.section()).toBe('editor');
    expect(nav.away()).toBe(false);
    await go('/plugins');
    expect(nav.section()).toBe('plugins');
    expect(nav.away()).toBe(true);
    await go('/shaders/waves');
    expect(nav.away()).toBe(false);
  });

  it('leads the Editor link to the selection’s canonical address', () => {
    const { nav, selectedId, href } = setup();
    expect(href(nav.editorLink())).toBe('/');
    selectedId.set('a b');
    expect(href(nav.editorLink())).toBe('/shaders/a%20b');
  });

  it('reopens the Plugins tab last shown, dropping a one-off package link', async () => {
    const { nav, go, href } = setup();
    expect(href(nav.pluginsLink())).toBe('/plugins');
    await go('/plugins?tab=installed&use=dev.example');
    expect(href(nav.pluginsLink())).toBe('/plugins?tab=installed&use=dev.example');
    await go('/');
    expect(href(nav.pluginsLink())).toBe('/plugins?tab=installed');
    await go('/plugins');
    await go('/shaders/waves');
    expect(href(nav.pluginsLink())).toBe('/plugins');
  });
});

describe('AppNavigationLinks', () => {
  it('marks the current section, a public shader counting as the editor', async () => {
    const { go } = setup();
    const fixture = TestBed.createComponent(AppNavigationLinks);
    const element = fixture.nativeElement as HTMLElement;
    const links = () =>
      [...element.querySelectorAll('nav a')].map((link) => [
        link.getAttribute('data-testid'),
        link.getAttribute('aria-current'),
      ]);
    await fixture.whenStable();
    expect(element.querySelector('nav')?.getAttribute('aria-label')).toBe('toolbar.sections');
    expect(links()).toEqual([
      ['open-editor', 'page'],
      ['open-plugins', null],
    ]);

    await go('/explore/abc');
    await fixture.whenStable();
    expect(links()).toEqual([
      ['open-editor', 'page'],
      ['open-plugins', null],
    ]);

    await go('/plugins');
    await fixture.whenStable();
    expect(links()).toEqual([
      ['open-editor', null],
      ['open-plugins', 'page'],
    ]);
  });
});
