import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const names = { properties: { x: number } };
const rows = { items: number };

/** Open a form that hides `p`; a handler writes to it as `a` shows its declaration and `b` a number. Then `b` leaves. */
const write = (layout: object, kept: unknown, given: object) => {
  const inject = (value: unknown) =>
    value === 1 ? { ...given, '/a': 1, '/b': 1 } : undefined;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        b: number,
        w: { ...number, controls: { inject } },
      },
      allOf: [
        { properties: { p: { ...layout, controls: { active: '/a === 1' } } } },
        { controls: { active: '/b === 1' }, properties: { p: number } },
      ],
    } as unknown as AuthoredSchema,
    defaultValue: { b: 0, p: kept },
  }) as FieldNode;
  root.find('/w')!.setValue(1 as never);
  root.find('/b')!.setValue(0 as never);
  return (root.outputValue as { p?: unknown }).p;
};

describe('what a rule writes to an address that keeps a value nobody sees', () => {
  it('goes into the list at a position', () => {
    expect(write(rows, [7, 8], { '/p/1': 21 })).toEqual([7, 8]);
  });

  it('goes into the object as a key where the address keeps an object', () => {
    expect(write(names, { x: 7 }, { '/p/0': 21 })).toEqual({ 0: 21, x: 7 });
  });

  it('adds the names of an object to those that the address keeps', () => {
    expect(write(names, { x: 7 }, { '/p': { x: 21, n: 22 } })).toEqual({
      n: 22,
      x: 7,
    });
  });
});

/** A handler shows `p`, whose rows apply while the condition holds, and a handler of the next wave gives it a list. */
const giveLater = (active: string, kept: unknown, given: unknown) => {
  const write = (entries: object) => ({
    ...number,
    controls: {
      inject: (value: unknown) => (value === 1 ? entries : undefined),
    },
  });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        w: write({ '/a': 1, '/u': 1 }),
        u: write({ '/p': given }),
      },
      allOf: [
        { controls: { active }, properties: { p: rows } },
        { properties: { p: { ...names, controls: { active: '/a === 1' } } } },
      ],
    } as unknown as AuthoredSchema,
    defaultValue: { a: 0, p: kept },
  }) as FieldNode;
  root.find('/w')!.setValue(1 as never);
  return (root.outputValue as { p?: unknown }).p;
};

describe('a row that a protected list shows itself', () => {
  it.each([[[9]], [[7]]])(
    'gives way to the field that appears there, which takes %j from the next wave',
    (given) => {
      expect(giveLater('/a === 1', [7], given)).toEqual(given);
    },
  );

  it('stays where its own value keeps the field away', () => {
    expect(giveLater('/p/0 !== 7', [7], [9])).toEqual([7]);
  });
});

/** `p` cannot show its object at first and takes `null`, its default. A handler turns that and gives `p` another object. */
it.each([
  ['the object field', (names: object, nothing: object) => [names, nothing]],
  ['the field of null', (names: object, nothing: object) => [nothing, names]],
])(
  'ends the names of an object in whose place %s took a default',
  (_, order) => {
    const inject = (value: unknown) =>
      value === 1 ? { '/b': 1, '/p': { n: 21 } } : undefined;
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { b: number, w: { ...number, controls: { inject } } },
        allOf: order(
          {
            properties: {
              p: { type: ['object', 'null'], ...names, default: null },
            },
          },
          {
            controls: { active: '/b !== 1' },
            properties: { p: { type: 'null' } },
          },
        ),
      } as unknown as AuthoredSchema,
      defaultValue: { b: 0, p: { x: 7 } },
    }) as FieldNode;
    root.find('/w')!.setValue(1 as never);
    expect((root.outputValue as { p?: unknown }).p).toEqual({ n: 21 });
  },
);

/** A handler shows `p` and gives it a list; a number on `p` hides the list until `b` leaves. */
describe.each([true, false])(
  'a list given as its field appears, under a number: %s',
  (isHidden) => {
    const give = (active: string) => {
      const inject = (value: unknown) =>
        value === 1 ? { '/a': 1, '/p': [68, 69] } : undefined;
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            a: number,
            b: number,
            w: { ...number, controls: { inject } },
          },
          allOf: [
            {
              properties: { p: { ...names, controls: { active: '/a === 1' } } },
            },
            ...(active === ''
              ? [
                  {
                    properties: {
                      p: { ...rows, controls: { active: '/a === 1' } },
                    },
                  },
                ]
              : [{ controls: { active }, properties: { p: rows } }]),
            { controls: { active: '/b === 1' }, properties: { p: number } },
          ],
        } as unknown as AuthoredSchema,
        defaultValue: { a: 0, b: isHidden ? 1 : 0 },
      }) as FieldNode;
      root.find('/w')!.setValue(1 as never);
      root.find('/b')!.setValue(0 as never);
      return (root.outputValue as { p?: unknown }).p;
    };

    it('goes to the rows that the field has already', () => {
      expect(give('')).toEqual([68, 69]);
    });

    it('stays with the list where rows begin only now, so they start empty', () => {
      expect(give('/a === 1')).toEqual([undefined, undefined]);
    });

    it('went to rows that leave, so the list has nothing of it', () => {
      expect(give('/a !== 1')).toEqual([undefined, undefined]);
    });
  },
);

/** The rows of `p` have no type, so the field shows an object whole. It appears with a default, to which a handler adds a name. */
it.each([
  ['another object', { y: 21 }, { y: 21 }],
  ['a list', [21], {}],
])(
  'protects the default and not what a handler added to it, from %s',
  (_, given, expected) => {
    const write = (entries: object) => ({
      ...number,
      controls: {
        inject: (value: unknown) => (value === 1 ? entries : undefined),
      },
    });
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: number,
          w: write({ '/a': 1, '/p/x': 11, '/u': 1 }),
          u: write({ '/p': given }),
          p: { ...rows, default: {}, controls: { active: '/a === 1' } },
        },
      } as unknown as AuthoredSchema,
      defaultValue: { a: 0 },
    }) as FieldNode;
    root.find('/w')!.setValue(1 as never);
    expect(root.find('/p')!.value).toEqual(expected);
  },
);

/** `p` keeps a list that its condition hides. The rows apply while its first value is 7, so they belonged to fields as the form opened. */
describe('a list given with the return that shows the kept one', () => {
  const give = (kept: unknown, given: object) => {
    const inject = (value: unknown) =>
      value === 1 ? { '/a': 1, ...given } : undefined;
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { a: number, w: { ...number, controls: { inject } } },
        allOf: [
          { controls: { active: '/p/0 === 7' }, properties: { p: rows } },
          { properties: { p: { ...names, controls: { active: '/a === 1' } } } },
        ],
      } as unknown as AuthoredSchema,
      defaultValue: { a: 0, p: kept },
    }) as FieldNode;
    root.find('/w')!.setValue(1 as never);
    return (root.outputValue as { p?: unknown }).p;
  };

  it('shows in the rows that are nobody else’s', () => {
    expect(give([7], { '/p': [9] })).toEqual([9]);
  });

  it('gives way to what the row kept once the field of the row appears', () => {
    expect(give([7, 8], { '/p': [7, 10] })).toEqual([7, 8]);
  });

  it('brings nothing of a kept row along when only one position is given', () => {
    expect(give([7, 8], { '/p/0': 9 })).toEqual([9, undefined]);
  });
});

/** The files below `settle` whose code matches, by their paths. */
const listFiles = (pattern: RegExp): string[] => {
  const settle = join(__dirname, '../..');
  return readdirSync(settle, { recursive: true, encoding: 'utf8' })
    .map((name) => join(settle, name))
    .filter((path) => path.endsWith('.ts') && !path.includes('__tests__'))
    .filter((path) => pattern.test(readFileSync(path, 'utf8')))
    .map((path) => relative(settle, path))
    .sort();
};

/**
 * A wave ends the original of a hidden address in one of these ways, and each asks first whether the original goes on: `keepPortion` and
 * `work.cutContainers` ask whether the container does (`isCut`, `isProtected`, or an object in the place of an object), a field that appears asks
 * `keepsOriginal`, and the rows of a list that appears are replaced only when the list had no value to read. What waits at a place without
 * the field is asked the same (`isCut`, `endWaiting`). A new name here has to ask as well.
 */
describe('who can end an original for a rule', () => {
  it('replaces what a hidden address keeps', () => {
    expect(listFiles(/(?<!function )\bkeepPortion\(/)).toEqual([
      'wave/utils/entry/completeWave.ts',
      'wave/utils/entry/keepHiddenPortions.ts',
      'wave/utils/entry/keepPortion.ts',
      'wave/utils/entry/settleCuts.ts',
      'wave/utils/entry/takePortions.ts',
    ]);
  });

  it('lists a container that does not go on', () => {
    expect(listFiles(/\bwork\.cutContainers\.set\(/)).toEqual([
      'utils/install/installValue/installRows.ts',
      'wave/utils/install/protectValue/noteCut.ts',
    ]);
  });

  it('replaces what a field keeps as it appears', () => {
    expect(
      listFiles(/(?<!function )\bstoreHidden\(/).filter((name) =>
        name.startsWith('wave/'),
      ),
    ).toEqual([
      'wave/utils/entry/grantEntries/grantEntry.ts',
      'wave/utils/entry/keepPortion.ts',
      'wave/utils/entry/proposeRows.ts',
    ]);
  });

  it('ends what waits at a place that has no field for it, whoever writes', () => {
    expect(
      listFiles(/(?<!function )\b(?:clearUnplaced|endWaiting|endKept)\(/),
    ).toEqual([
      'utils/install/endWaiting.ts',
      'utils/install/installValue.ts',
      'utils/install/installValue/installLayout.ts',
      'utils/instances/installInitial.ts',
      'wave/utils/entry/grantField.ts',
      'wave/utils/entry/grantField/endKept.ts',
      'wave/utils/entry/takePortions.ts',
      'wave/utils/install/installFormula.ts',
    ]);
  });
});
