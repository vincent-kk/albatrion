import { expect, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Schema } from '../../__tests__/step-reference/types';
import { compareSelectedFieldHistory } from './fixtures/compareSelectedFieldHistory';

it.each([
  { name: 'p then q', reverse: false, recover: false, loopOnP: true },
  { name: 'q then p', reverse: true, recover: false, loopOnP: true },
  { name: 'recovery', reverse: false, recover: true, loopOnP: true },
  { name: 'plain gate on p', reverse: false, recover: false, loopOnP: false },
])(
  'compares the installed terminal source after an independent Solve failure ($name)',
  ({ reverse, recover, loopOnP }) => {
    const p = {
      controls: {
        active: loopOnP ? './force || (./loop && ./p/x === 2)' : './force',
      },
      properties: { p: { options: { terminal: true } } },
    };
    const q = {
      controls: { active: './a && ./q/y === 1' },
      properties: { q: { options: { terminal: true } } },
    };
    const schema: Schema = {
      type: 'object',
      properties: {
        force: { type: 'boolean' },
        loop: { type: 'boolean' },
        a: { type: 'boolean' },
        p: { type: 'object', properties: { x: { type: 'number' } } },
        q: { type: 'object', properties: { y: { type: 'number' } } },
      },
      allOf: reverse ? [q, p] : [p, q],
    };
    const load = {
      kind: 'load',
      value: { force: true, loop: true, a: true, q: { y: '1' }, p: { x: '2' } },
    } as const;
    const initial = step(schema, undefined, load);
    expect(initial.error?.kind).toBe('solve');
    expect(initial.readings.get('/p')).toMatchObject({
      strategy: 'terminal',
      keptSource: { x: '2' },
    });

    const forceOff = { path: '/force', value: false };
    compareSelectedFieldHistory(
      schema,
      recover
        ? [
            load,
            forceOff,
            { path: '/a', value: false },
            { path: '/loop', value: false },
          ]
        : [load, forceOff],
    );
  },
);
