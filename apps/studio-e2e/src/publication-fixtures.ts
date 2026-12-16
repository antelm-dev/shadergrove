import { DEFAULT_RENDER, type ShaderPayload } from '@shadergrove/shared/model';
import { DEFAULT_VERTEX, createProject } from '@shadergrove/shared/project';

const FRAGMENT = [
  'precision highp float;',
  'uniform vec2 iResolution;',
  'uniform float u_speed;',
  'void main() { gl_FragColor = vec4(gl_FragCoord.xy / iResolution, u_speed, 1.0); }',
].join('\n');

/**
 * A complete snapshot for a mocked publication: a public shader opens with its
 * render running and every source on screen, so a partial one would not do.
 */
export function publishedShader(id: string, name: string): ShaderPayload {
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
    controls: [
      { key: 'speed', type: 'number', label: 'Speed', default: 0.5, min: 0, max: 1, step: 0.1 },
    ],
    render: DEFAULT_RENDER,
    fragment: FRAGMENT,
    vertex: DEFAULT_VERTEX,
    presets: [],
    channels: [channel, channel, channel, channel],
    thumbnail: null,
    project: createProject(FRAGMENT, DEFAULT_VERTEX),
  };
}
