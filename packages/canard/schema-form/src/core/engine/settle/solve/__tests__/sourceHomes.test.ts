import { expect, expectTypeOf, it } from 'vitest';

import type { FieldSource } from '../../types/sourceState';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('excludes whole container values from split storage and envelopes from whole storage', () => {
  type Binding = Pick<FieldSource, 'slot' | 'path' | 'template'>;
  expectTypeOf<
    Binding & {
      storage: 'split';
      value: { child: string };
      object: Record<string, never>;
    }
  >().not.toMatchTypeOf<FieldSource>();
  expectTypeOf<
    Binding & {
      storage: 'split';
      value: readonly [string];
      array: { length: number; rawExtras: [] };
    }
  >().not.toMatchTypeOf<FieldSource>();
  expectTypeOf<
    Binding & {
      value: readonly [string];
      array: { length: number; rawExtras: [] };
    }
  >().not.toMatchTypeOf<FieldSource>();
});

it('reflects a standalone child update with the same stored container envelopes', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: { child: { type: 'string' } },
    },
    undefined,
  );
  const template = input.blueprint.root;
  const child = template.childEntries[0]?.node;
  if (!child) throw new Error('Expected a declared child');
  const slot = input.resolveSourceSlot(['child'], child.id, 'root');
  const root = {
    slot: 'root',
    path: [],
    template: template.id,
    storage: 'split',
    rawContainer: 'object',
    object: { opaque: 'kept' },
    value: undefined,
  } satisfies FieldSource;
  const sources = new Map<string, FieldSource>([
    ['root', root],
    [slot, { slot, path: ['child'], template: child.id, value: 'before' }],
  ]);
  expect(solve({ ...input, sources })).toMatchObject({
    view: { output: { child: 'before', opaque: 'kept' } },
  });
  sources.set(slot, {
    slot,
    path: ['child'],
    template: child.id,
    value: 'after',
  });
  expect(solve({ ...input, sources })).toMatchObject({
    view: { output: { child: 'after', opaque: 'kept' } },
  });
  expect(sources.get('root')).toBe(root);
});
