import { expect, it } from 'vitest';

import { runGateSelectionCase } from './helpers/runGateSelectionCase';

it('relocated child follows a value-only write after its host was located', () => {
  runGateSelectionCase(
    {
      name: 'value-only change after relocated host locate',
      schema: {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          p: {
            type: 'object',
            properties: {
              child: {
                type: 'string',
                controls: { active: '#/later === true' },
              },
            },
          },
        },
        allOf: [
          {
            controls: { active: './mode === "x"' },
            properties: { later: { type: 'boolean' } },
          },
        ],
      },
      input: { mode: 'x', p: { child: 'P' } },
      writes: [{ path: '/later', value: true }],
    },
    (root) =>
      expect(
        root.__childrenByName__?.p?.__childrenByName__?.child !== undefined,
      ).toBe(root.__childrenByName__?.later?.__outputValue__ === true),
  );
});

it('relocated declaring-host reader follows a sibling gate that flips mid-round', () => {
  runGateSelectionCase(
    {
      name: 'declaring-host reader after a mid-round sibling gate flip',
      schema: {
        type: 'object',
        properties: {
          X: {
            type: 'object',
            properties: {
              current: {
                type: 'object',
                properties: {
                  b: { type: 'string' },
                  a: {
                    type: 'string',
                    controls: {
                      active: '(#/X)?.current?.b === "B"',
                    },
                  },
                  reader: {
                    type: 'string',
                    controls: {
                      active: '(#/X)?.current?.a === "A"',
                    },
                  },
                },
              },
            },
          },
        },
      },
      input: { X: { current: { b: 'no', a: 'A' } } },
      writes: [{ path: '/X/current/b', value: 'B' }],
    },
    (root) => {
      const current = root.__childrenByName__?.X?.__childrenByName__?.current;
      expect(current?.__childrenByName__?.reader !== undefined).toBe(
        current?.__childrenByName__?.a?.__outputValue__ === 'A',
      );
    },
  );
});
