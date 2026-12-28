import { afterEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { CompileUnit } from '../../types/compileUnit';
import * as origins from '../compileGraph/utils/resolveRead/utils/listReadOrigins';
import * as parents from '../compileGraph/utils/resolveRead/utils/indexParents';
import * as relative from '../compileGraph/utils/resolveRead/utils/resolveRelativeCells';

const number = { type: 'number' } as const;

afterEach(() => {
  vi.restoreAllMocks();
});

it('shares the reverse index and each route across sibling readers of two recursive lists', () => {
  const index = vi.spyOn(parents, 'indexParents');
  const paths = vi.spyOn(origins, 'listReadOrigins');
  const routes = vi.spyOn(relative, 'resolveRelativeCells');
  const rows = { type: 'array', items: { $ref: '#/$defs/node' } } as const;
  const formula = (derived: string) => ({ ...number, controls: { derived } });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows },
      $defs: {
        node: {
          type: 'object',
          properties: {
            x: number,
            y: number,
            left: rows,
            right: rows,
            d: formula('../../0/x + 1'),
            twice: formula('../../0/x * 2'),
            other: formula('../../0/y + 2'),
          },
        },
      },
    },
    defaultValue: {
      rows: [{ x: 1, y: 2, left: [{ x: 3, y: 4 }], right: [{ x: 5, y: 6 }] }],
    },
  });
  expect(root.find('/rows/0/right/0/d')!.value).toBe(6);
  expect(root.find('/rows/0/left/0/twice')!.value).toBe(6);
  expect(root.find('/rows/0/left/0/other')!.value).toBe(6);
  expect(index).toHaveBeenCalledTimes(1);
  expect(paths).toHaveBeenCalledTimes(2);
  const maps = routes.mock.results.map((result) => result.value);
  expect(maps).toHaveLength(3);
  expect(maps[0]).toBeDefined();
  expect(maps[1]).toBe(maps[0]);
  expect(maps[2]).not.toBe(maps[0]);
});

it('does not look for the root again or index parents for a finite reference', () => {
  const index = vi.spyOn(parents, 'indexParents');
  let climbs = 0;
  const track = (unit: CompileUnit): CompileUnit =>
    new Proxy(unit, {
      get(target, key) {
        if (key !== 'parent') return Reflect.get(target, key);
        if (!target.parent) return null;
        climbs++;
        return track(target.parent);
      },
    });
  const resolve = relative.resolveRelativeCells;
  const routes = vi
    .spyOn(relative, 'resolveRelativeCells')
    .mockImplementation((unit, read) => resolve(track(unit), read));
  const fields = {
    x: number,
    d: { ...number, controls: { derived: '../../../x + 1' } },
  };
  const inner = {
    type: 'array',
    items: { type: 'object', properties: fields },
  } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        tag: { $ref: '#/$defs/tag' },
        x: number,
        sub: {
          type: 'array',
          items: { type: 'object', properties: { ...fields, sub: inner } },
        },
      },
      $defs: { tag: number },
    },
    defaultValue: { x: 1, sub: [{ x: 4, sub: [{}] }] },
  });
  expect(root.find('/sub/0/d')!.value).toBe(2);
  expect(root.find('/sub/0/sub/0/d')!.value).toBe(5);
  expect(routes).toHaveBeenCalledTimes(2);
  expect(index).not.toHaveBeenCalled();
  expect(climbs).toBe(0);
});
