import type { OperationInput } from '../../../../../../structures/contract/types/calculator';
import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { operate } from '../../operate';
import { type compileForm, createEngineState } from './createEngineState';

export const NUMBER = { type: 'number' };
const ROW = {
  type: 'object',
  properties: {
    a: { type: 'number', default: 1 },
    b: {
      type: 'number',
      controls: { derived: '(../a ?? 0) + (../../../t ?? 0)' },
    },
    sub: { type: 'array', items: NUMBER },
  },
};
/** One form per mechanism that keeps something between inputs. */
export const FORMS: Record<string, Parameters<typeof compileForm>[0]> = {
  'defaults, flags and context': {
    type: 'object',
    required: ['a'],
    properties: {
      a: { type: 'number', default: 1 },
      b: { type: 'number', controls: { derived: '../a * (@.scale ?? 1)' } },
      c: {
        type: 'string',
        controls: { visible: '(../a ?? 0) > 1', readOnly: '@.scale === 2' },
      },
      d: {
        type: 'object',
        properties: {
          e: { type: 'boolean', default: true },
          f: { type: 'string' },
        },
      },
      broken: {
        type: 'number',
        controls: { derived: '../a === 2 ? missing.name : 1' },
      },
    },
  },
  'items read from outside': {
    type: 'object',
    properties: {
      t: { type: 'number', default: 5 },
      first: {
        type: 'number',
        controls: { derived: '(../rows/0/a ?? 0) + 1' },
      },
      deep: {
        type: 'number',
        controls: { derived: '(../rows/1/sub/0 ?? 0) + 1' },
      },
      rows: { type: 'array', items: ROW },
    },
  },
  'a virtual group': {
    type: 'object',
    options: { virtual: { period: { fields: ['a', 'b'] } } },
    properties: {
      a: NUMBER,
      b: NUMBER,
      t: {
        type: 'number',
        controls: { inject: (value: unknown) => ({ '../b': value }) },
      },
    },
  },
  'a tuple': {
    type: 'object',
    properties: {
      tags: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'string', default: 'p' }],
        items: { type: 'number', default: 0 },
      },
    },
  },
  'tuple rows with other fields': {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        prefixItems: [{ type: 'object', properties: { a: NUMBER } }],
        items: {
          type: 'object',
          properties: { k: NUMBER, sub: { type: 'array', items: NUMBER } },
        },
      },
    },
  },
  'inject handlers': {
    type: 'object',
    properties: {
      t: {
        type: 'number',
        default: 3,
        controls: {
          inject: (value: unknown) => ({ '../rows/1/a': value, '../u': 'x' }),
        },
      },
      u: {
        type: 'string',
        controls: {
          inject: () => {
            throw new Error('handler');
          },
        },
      },
      rows: { type: 'array', items: ROW },
    },
  },
  'a handler that writes a list': {
    type: 'object',
    properties: {
      t: {
        type: 'number',
        controls: {
          inject: (value: unknown) => ({ '../rows': [{ a: value }, { a: 1 }] }),
        },
      },
      rows: { type: 'array', items: ROW },
    },
  },
  'handlers in a list that leaves its empty end out, beside a formula': {
    type: 'object',
    properties: {
      t: NUMBER,
      d: {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            options: { omitTrailingEmpty: true },
            items: {
              type: 'object',
              properties: {
                a: {
                  type: 'number',
                  controls: { inject: (value: unknown) => ({ '/t': value }) },
                },
                b: { type: 'number', controls: { derived: '(/t ?? 0) + 1' } },
              },
            },
          },
          e: { type: 'number', controls: { derived: '(/t ?? 0) * 2' } },
        },
        controls: { inject: () => ({ '/seen': 1 }) },
      },
      seen: NUMBER,
      tags: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            a: {
              type: 'number',
              controls: { derived: 'Object.keys((/d) ?? {}).length' },
            },
          },
        },
      },
    },
  },
  'gated fields': {
    type: 'object',
    properties: {
      on: NUMBER,
      g: { type: 'string', default: 'd', controls: { active: '../on === 2' } },
      o: {
        type: 'object',
        controls: { active: '../on === 2' },
        properties: {
          p: { type: 'number', default: 1 },
          q: { type: 'string' },
        },
      },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            a: {
              type: 'number',
              default: 1,
              controls: { active: '../k === 2' },
            },
            k: NUMBER,
          },
        },
      },
    },
  },
  'rows that are the first to read an object and a list outside': {
    type: 'object',
    properties: {
      on: NUMBER,
      d: { type: 'object', properties: { f: { type: 'string' } } },
      tags: { type: 'array', items: NUMBER },
      rows: {
        type: 'array',
        controls: { active: '../on !== 0' },
        items: {
          type: 'object',
          properties: {
            a: {
              type: 'number',
              default: 1,
              controls: { active: '(../../../d)?.f === undefined' },
            },
            k: {
              type: 'number',
              controls: { derived: '((/tags) || []).length' },
            },
          },
        },
      },
    },
  },
  'fields of changing type': {
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: {},
    oneOf: [
      {
        type: 'object',
        properties: {
          kind: { type: 'number', const: 0 },
          v: { type: 'string', default: 'x' },
        },
      },
      {
        type: 'object',
        properties: {
          kind: { type: 'number', const: 2 },
          v: { type: 'number', default: 1 },
        },
      },
    ],
  },
  'a calculated recursion': {
    type: 'object',
    properties: {
      kids: { type: 'array', items: { $ref: '#' } },
      v: NUMBER,
      below: { type: 'number', controls: { derived: '(../v ?? 0) + 1' } },
    },
  },
  'a recursion with handlers': {
    type: 'object',
    $defs: {
      node: {
        type: 'object',
        properties: {
          v: {
            type: 'number',
            controls: {
              inject: (value: unknown) =>
                value === 2 ? { '../w': 2 } : undefined,
            },
          },
          w: NUMBER,
          kids: {
            type: 'array',
            items: {
              type: 'object',
              properties: { next: { $ref: '#/$defs/node' } },
            },
          },
        },
      },
    },
    properties: { tree: { $ref: '#/$defs/node' } },
  },
};
/** Data the forms open with or are reset to. */
export const LOADS: readonly unknown[] = [
  undefined,
  {
    a: 2,
    d: { f: 'x' },
    t: 2,
    on: 2,
    kind: 4,
    v: [1, 2],
    rows: [
      { a: 4, sub: [1] },
      { k: 2, extra: 1 },
    ],
    tags: ['q', 'r', 1],
    tree: { v: 2, kids: [{ next: { v: 2 } }, { next: { v: 1 } }] },
    kids: [{ v: 2 }, { kids: [{ v: 1 }] }],
  },
  {
    on: 0,
    kind: 3,
    b: 6,
    v: { p: 1, extra: 2 },
    next: { v: 1, next: { v: 2 } },
    rows: [{ b: 8 }],
    tags: ['q'],
    kids: [{ v: 1 }],
    tree: { kids: [{ next: { kids: [{ next: { v: 2 } }] } }] },
  },
];
const VALUES: readonly unknown[] = [
  undefined,
  0,
  2,
  3,
  4,
  '',
  'x',
  { a: 2, k: 2 },
  { a: 4, sub: [1, 2], extra: 1 },
  { v: 2, kids: [{ v: 2 }, { next: { v: 2 } }] },
  { v: 3, next: { v: 4 } },
  { p: 3 },
  [1],
  [{ a: 7 }, { k: 2 }, { v: 2 }],
];
const CONTEXTS: readonly unknown[] = [{ scale: 1 }, { scale: 2 }, { scale: 3 }];

/**
 * Create a repeatable source of numbers.
 * @param seed - The start of the sequence.
 * @returns Draws the next number from 0 up to 1.
 */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
}
const pick = <Item>(list: readonly Item[], random: () => number): Item =>
  list[Math.floor(random() * list.length)]!;

/**
 * Draw one input on what the form shows now.
 * @param engineState - The form.
 * @param random - The source of numbers.
 * @returns The input; its target is an address, so another form takes the same input.
 */
export function drawInput(
  { state }: EngineState,
  random: () => number,
): OperationInput {
  const live = state!.kind.flatMap((kind, id) =>
    state!.live[id] && kind <= ARRAY ? [id] : [],
  );
  const draw = random();
  if (draw < 0.08)
    return {
      kind: 'load',
      scope: 'formReset',
      value: pick(LOADS, random),
      context: random() < 0.5 ? pick(CONTEXTS, random) : undefined,
    };
  if (draw < 0.16) return { kind: 'context', value: pick(CONTEXTS, random) };
  const id = pick(live, random);
  const target = { segments: readTypedPath(state!, id) };
  if (draw < 0.22) return { kind: 'reset', target };
  const arrays = live.filter(
    (each) =>
      state!.kind[each] === ARRAY &&
      state!.template[each].template[state!.local[each]] !== null,
  );
  if (draw < 0.55 && arrays.length) {
    const array = pick(arrays, random);
    const index = Math.floor(random() * (state!.members[array] + 1));
    const value = pick(VALUES, random);
    const kind = pick(
      ['push', 'pop', 'insert', 'remove', 'update', 'clear'] as const,
      random,
    );
    return {
      kind: 'array',
      target: { segments: readTypedPath(state!, array) },
      verb: { kind, index, value },
    };
  }
  const isMerge = state!.kind[id] === OBJECT && random() < 0.5;
  return {
    kind: 'write',
    target,
    mode: isMerge ? 'merge' : 'replace',
    origin: 'call',
    value: pick(VALUES, random),
  };
}

export const SERVICES = { context: { scale: 1 }, initialData: undefined };

/**
 * Mount a form.
 * @param compiled - The compiled form.
 * @param value - The data it opens with.
 * @returns The engine state after the first load.
 */
export function mount(
  compiled: ReturnType<typeof compileForm>,
  value: unknown,
): EngineState {
  const engineState = createEngineState(compiled);
  operate(engineState, SERVICES, { kind: 'load', scope: 'mount', value });
  return engineState;
}
/** Run one input on a form. */
export const run = (engineState: EngineState, input: OperationInput) =>
  operate(engineState, SERVICES, input);
