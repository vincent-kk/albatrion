import type { RequirementEntry } from './types';

/**
 * Family 10 of the settlement requirement sheet: a default is given once, on the final value, after a rule's whole
 * write of an ancestor omits its key, as a fresh load of the final sources gives it. A default that an earlier
 * commit gave and a later settlement's write empties is not given again (documented class 2).
 */
export const defaultAfterWholeWriteEntries: readonly RequirementEntry[] = [
  {
    // requirement changed by the load definition
    line: 'order attack M2',
    scene: {
      id: 'requirements/item-default-emptied-by-a-derived-array-write',
      origin:
        'attack on the dependency-order model M2: a derived array write that omits a key empties the default of an item position that existed at the load',
      schema: {
        type: 'object',
        properties: {
          s: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../s' } },
          rule: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'string' } } },
          },
          none: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'string' } } },
          },
          items: {
            type: 'array',
            controls: { derived: '../d1 === 1 ? ../rule : ../none' },
            items: {
              type: 'object',
              properties: {
                a: { type: 'string' },
                b: { type: 'string', default: 'DEF' },
              },
            },
          },
        },
      },
      load: { s: 1, items: [{ a: 'INIT' }], rule: [{ a: 'RULE' }], none: [] },
      steps: [],
      probes: ['value /items'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /items': [{ a: 'RULE', b: 'DEF' }] },
    },
  },
  {
    line: 'pass attack P9',
    scene: {
      id: 'requirements/child-default-emptied-by-a-derived-object-write',
      origin:
        'attack on the consistent-pass model P9: a derived object write that omits a key empties the default of that key',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          r1: { type: 'object', properties: { x: { type: 'string' } } },
          r2: {
            type: 'object',
            properties: { x: { type: 'string' }, y: { type: 'string' } },
          },
          o: {
            type: 'object',
            controls: { derived: '../a === 1 ? ../r1 : ../r2' },
            properties: {
              x: { type: 'string' },
              y: { type: 'string', default: 'DEF' },
            },
          },
        },
      },
      load: { a: 1, r1: { x: 'RULE' }, r2: { x: 'I', y: 'I' } },
      steps: [],
      probes: ['value /o'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /o': { x: 'RULE', y: 'DEF' } },
    },
  },
];
