import { expect, it } from 'vitest';

import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';

import { terminalChildOpening } from '../../../__tests__/step-reference/engine-readings/fixtures/strategy/terminalChildOpening';

it('retains the terminal payload when its provisional opening is followed by departure', () => {
  const root = buildFieldNodeTree({
    useSelectedStrategy: true,
    jsonSchema: {
      type: 'object',
      properties: {
        close: { type: 'boolean' },
        show: { type: 'boolean' },
        fill: { type: 'boolean' },
        start: {
          type: 'boolean',
          controls: { injectTo: (value) => (value ? { '/close': false } : {}) },
        },
        relay: {
          type: 'boolean',
          controls: {
            derived: '/start && !/close && /show',
            injectTo: (value) => (value ? { '/show': false, '/side': 2 } : {}),
          },
        },
        side: { type: 'number' },
        p: {
          type: 'object',
          controls: { active: '/show' },
          properties: {
            x: {
              type: 'number',
              allOf: [{ controls: { active: '/fill' }, default: 7 }],
            },
          },
          allOf: [
            { controls: { active: '/close' }, options: { terminal: true } },
          ],
        },
      },
    },
  });
  mountFieldNode(root, {
    close: true,
    show: true,
    fill: true,
    start: false,
    side: 1,
    p: { x: 'bad' },
  });
  const host = root.find('/p')!;
  expect(host.value).toEqual({ x: 'bad' });

  root.find('/start')!.setValue(true);
  expect(root.find('/p')).toBeNull();
  expect(root.find('/side')!.value).toBe(2);

  root.find('/start')!.setValue(false);
  root.find('/fill')!.setValue(false);
  root.find('/show')!.setValue(true);
  expect(root.find('/p')).not.toBe(host);
  expect(root.find('/p/x')!.value).toBeUndefined();
  expect(root.find('/p/x')!.isMisfit).toBe(true);
});

it('installs the payload of a terminal child whole when its host opens', () => {
  const { schema, data } = terminalChildOpening;
  const root = buildFieldNodeTree({
    useSelectedStrategy: true,
    jsonSchema: schema,
  });
  mountFieldNode(root, data);

  root.find('/close')!.setValue(false);

  expect(root.inactiveValues).toEqual([]);
  expect(root.find('/p/r')?.value).toEqual({ x: 5 });
});
