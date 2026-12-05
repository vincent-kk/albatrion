import { failedSolveReplay } from './specialDefaultReplays';
import type { ReplayScene } from './types';

/** Retain interpretation stages and deeply nested deferred readings across later work. */
export const lateStageReplays: Readonly<Record<string, ReplayScene>> = {
  'an intermediate fill view': {
    schema: { type: 'object', properties: {
      first: { type: 'number', default: 1 },
      second: { type: 'number', default: 2, controls: { active: '../first === 1' } },
      third: { type: 'number', default: 3, controls: { active: '../second === 2' } },
    } },
    value: {},
    latePaths: ['/first', '/second', '/third'],
    lateStage: 'fill',
  },
  'a budget diagnostic view': {
    ...failedSolveReplay,
    latePaths: ['/go', '/p', '/copy'],
    lateStage: 'diagnostic',
  },
  'a borrowed attachment two levels below an unchanged container': {
    schema: { type: 'object', properties: {
      edit: { type: 'number' },
      first: { type: 'number', default: 1 },
      second: { type: 'number', default: 2, controls: { active: '../first === 1' } },
      third: { type: 'number', default: 3, controls: { active: '../second === 2' } },
      outer: { type: 'object', properties: {
        inner: { type: 'object', properties: {
          attached: { type: 'string', controls: { injectTo: () => undefined, resetInteraction: '@.clear' } },
        } },
      } },
    } },
    value: { edit: 0, outer: { inner: { attached: 'held' } } },
    operations: [{ kind: 'write', path: '/edit', value: 1 }, { kind: 'write', path: '/edit', value: 2 }],
    latePaths: ['/outer/inner/attached'],
    lateStage: 'fill',
  },
  'a borrowed run over a virtual group tuple': {
    schema: { type: 'object', properties: {
      edit: { type: 'number' },
      group: {
        type: 'object',
        properties: { left: { type: 'string' }, right: { type: 'string' } },
        options: { virtual: { pair: { fields: ['left', 'right'] } } },
      },
    } },
    value: { edit: 0, group: { left: 'L', right: 'R' } },
    operations: [{ kind: 'write', path: '/edit', value: 1 }, { kind: 'write', path: '/edit', value: 2 }],
    latePaths: ['/group/pair', '/group/left', '/group/right'],
    lateStage: 'published',
  },
};
