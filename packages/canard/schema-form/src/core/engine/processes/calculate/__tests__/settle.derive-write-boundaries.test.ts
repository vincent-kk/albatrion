import { describe, expect, it } from 'vitest';

import { replayDerivedWrites } from './fixtures/replayDerivedWrites';

describe('derived writes across gates, injections, parent-scoped rules and virtual targets', () => {
  it('includes expression reads and watches of a disabled fragment', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source' } },
        },
        allOf: [
          {
            controls: { active: './enabled' },
            properties: {
              dormant: {
                type: 'number',
                controls: { derived: '../target', watch: ['../target'] },
              },
            },
          },
        ],
      },
      { enabled: false, source: 1 },
      [{ path: '/source', value: 2 }],
    );
    expect(result.root.__outputValue__).toEqual({
      enabled: false,
      source: 2,
      target: 2,
    });
    expect(result.root.__childrenByName__?.dormant).toBeUndefined();
  });

  it('rejects ancestor targets intersecting a descendant gate read', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) => ({ '/group': { flag: value } }),
            },
          },
          group: {
            type: 'object',
            properties: { flag: { type: 'number' } },
            allOf: [
              {
                controls: { active: './flag > 1' },
                properties: { fresh: { type: 'number', default: 8 } },
              },
            ],
          },
        },
      },
      { source: 0, group: { flag: 0 } },
      [{ path: '/source', value: 2 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 2,
      group: { flag: 2, fresh: 8 },
    });
  });

  it('binds parent-scoped rules and target watches without treating a path prefix as ancestry', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { watch: ['../source'] } },
          targetLong: { type: 'number', controls: { derived: '../source' } },
          sink: { type: 'number', controls: { derived: '../target' } },
        },
        controls: {
          fields: [
            { targets: ['target'], controls: { derived: './source + 1' } },
          ],
        },
      },
      { source: 1 },
      [{ path: '/source', value: 3 }],
    );
    expect(result.root.__outputValue__).toEqual({
      source: 3,
      target: 4,
      targetLong: 3,
      sink: 4,
    });
  });

  it('does not skip a virtual write whose actual targets are sibling paths', () => {
    const result = replayDerivedWrites(
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          a: { type: 'number' },
          b: { type: 'number' },
          sink: { type: 'number', controls: { derived: '../a + 1' } },
        },
        options: {
          virtual: {
            tuple: {
              fields: ['a', 'b'],
              controls: { derived: '[(../source), (../source)]' },
            },
          },
        },
      },
      { source: 1 },
      [{ path: '/source', value: 3 }],
      { reference: false },
    );
    expect(result.root.__childrenByName__!.a.source).toBe(3);
    expect(result.root.__childrenByName__!.sink.source).toBe(4);
  });
});
