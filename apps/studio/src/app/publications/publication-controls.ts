import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type GUI from 'lil-gui';

import type { ShaderControl, ShaderParams } from '@shadergrove/shared/model';
import { addControls } from '../ui/inspector/gui-panel';

/**
 * A public shader's controls, to play with while looking at it. They drive the
 * page's preview and nothing else: no store, no save, gone with the page. A
 * copy starts from the published defaults like any other.
 *
 * lil-gui is imported after the first browser render: it injects a stylesheet
 * on import, which would throw during SSR.
 */
@Component({
  selector: 'app-publication-controls',
  template: `<div #host class="gui-host"></div>`,
  styles: `
    :host {
      display: block;
    }

    .gui-host ::ng-deep .lil-gui.lil-root {
      --background-color: transparent;
      --width: 100%;

      max-height: none;
      width: 100%;
    }

    .gui-host ::ng-deep .lil-gui.lil-root > .lil-title {
      display: none;
    }
  `,
})
export class PublicationControls {
  readonly controls = input.required<readonly ShaderControl[]>();
  readonly params = model.required<ShaderParams>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly lib = signal<typeof GUI | null>(null);
  private gui: GUI | null = null;

  constructor() {
    afterNextRender(async () => this.lib.set((await import('lil-gui')).default));

    effect(() => {
      const GuiClass = this.lib();
      const controls = this.controls();
      if (GuiClass) untracked(() => this.rebuild(GuiClass, controls));
    });

    inject(DestroyRef).onDestroy(() => this.gui?.destroy());
  }

  private rebuild(GuiClass: typeof GUI, controls: readonly ShaderControl[]): void {
    this.gui?.destroy();
    const gui = new GuiClass({ container: this.host().nativeElement, injectStyles: true });
    this.gui = gui;
    addControls(gui, { ...this.params() }, controls, (key, value) =>
      this.params.update((params) => ({ ...params, [key]: value })),
    );
  }
}
