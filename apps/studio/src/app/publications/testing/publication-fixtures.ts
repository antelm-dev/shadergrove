import { Component, input, model } from '@angular/core';

import { DEFAULT_RENDER, type ShaderControl, type ShaderPayload } from '@shadergrove/shared/model';
import { DEFAULT_VERTEX, createProject } from '@shadergrove/shared/project';
import type { PublicationDetail } from '@shadergrove/shared/publication';

/** A complete snapshot, as the server sends one: an Image pass, one control, no textures. */
export function publishedShader(id: string, name = id): ShaderPayload {
  const controls: ShaderControl[] = [
    { key: 'speed', type: 'number', label: 'Speed', default: 1, min: 0, max: 4, step: 0.1 },
  ];
  const channel = {
    ext: null,
    width: 0,
    height: 0,
    wrap: 'clamp',
    filter: 'linear',
    flipY: true,
    data: null,
  } as const;
  return {
    id,
    name,
    description: '',
    controls,
    render: DEFAULT_RENDER,
    fragment: 'void main() { gl_FragColor = vec4(u_speed); }',
    vertex: DEFAULT_VERTEX,
    presets: [],
    channels: [channel, channel, channel, channel],
    thumbnail: null,
    project: createProject('void main() { gl_FragColor = vec4(u_speed); }', DEFAULT_VERTEX),
  };
}

/** Stand-ins for what needs WebGL, Monaco or lil-gui, recording what the page gives them. */
@Component({ selector: 'app-publication-preview', template: 'running' })
export class PreviewStub {
  readonly publication = input.required<PublicationDetail>();
  readonly params = input<unknown>(null);
}

@Component({ selector: 'app-code-editor', template: '{{ doc().value }}' })
export class CodeEditorStub {
  readonly doc = input.required<{ id: string; value: string }>();
  readonly liveIds = input<readonly string[] | null>(null);
  readonly readOnly = input(false);
  readonly appearance = input<unknown>(null);
}

@Component({ selector: 'app-publication-controls', template: '' })
export class ControlsStub {
  readonly controls = input.required<readonly ShaderControl[]>();
  readonly params = model.required<Record<string, unknown>>();
}
