import { FormWarningCode } from '@/schema-form/errors';

import type { BoundaryScene } from '../types';

/** The warning a write through a retired reference delivers. */
const DETACHED_WRITE = `warning ${FormWarningCode.DetachedNodeWrite} write`;

/** An object with a list of the given items and two unrelated strings, `a` and `b`, to write beside it. */
const listOfStrings = (items: Record<string, unknown>, options?: object) => ({
  type: 'object' as const,
  properties: {
    list: { type: 'array' as const, items, ...(options ? { options } : {}) },
    a: { type: 'string' as const },
    b: { type: 'string' as const },
  },
});

/**
 * Batched writes: a batch must leave the stored state the same calls leave one after the other (batch design T2),
 * keep untouched positions as they were and report nothing as written there (T3).
 */
export const batchedWriteScenes: readonly BoundaryScene[] = [
  {
    id: 'batched-writes/untouched-union-keeps-its-value',
    origin:
      'batch differences D2, D15 and D26 (probe P1): a batch rewrites an untouched union and refreshes it',
    schema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        a: { type: 'string' },
        b: { type: 'string' },
        data: { type: ['string', 'number'] },
      },
      allOf: [
        {
          controls: { active: './flag === true' },
          properties: { data: { type: 'number' } },
        },
      ],
    },
    load: { flag: true, data: '2', a: 'a' },
    steps: [
      { set: '/a', value: 'b' },
      { set: '/b', value: 'c' },
    ],
    probes: ['source /data', 'value /data', 'refresh /data'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'source /data': '2', 'value /data': 2, 'refresh /data': false },
  },
  {
    id: 'batched-writes/untouched-omit-empty-item',
    origin:
      'batch difference D3 (probe P2): an untouched empty item of an omitEmpty list becomes null',
    schema: listOfStrings({ type: 'string', options: { omitEmpty: true } }),
    load: { list: ['a', '', 'c'] },
    steps: [
      { set: '/a', value: '2' },
      { set: '/b', value: '3' },
    ],
    probes: ['source /list/1', 'value /list/1', 'refresh /list/1'],
    modes: ['sequential', 'batch'],
    state: 'known',
    expected: {
      'source /list/1': '',
      'value /list/1': '',
      'refresh /list/1': false,
    },
    difference:
      'The refresh channel records a batch delivery for the untouched item.',
    known: {
      sequential: {
        'source /list/1': '',
        'value /list/1': '',
        'refresh /list/1': false,
      },
      batch: {
        'source /list/1': '',
        'value /list/1': '',
        'refresh /list/1': true,
      },
    },
  },
  {
    id: 'batched-writes/untouched-nullable-item-without-value',
    origin:
      'batch difference D4 (probe P3): an untouched nullable item without a value becomes null',
    schema: listOfStrings({ type: ['string', 'null'] }),
    load: { list: [undefined, 'b'] },
    steps: [
      { set: '/a', value: '2' },
      { set: '/b', value: '3' },
    ],
    probes: ['source /list/0', 'value /list/0'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'source /list/0': undefined, 'value /list/0': undefined },
  },
  {
    id: 'batched-writes/untouched-trailing-empty-items',
    origin:
      'batch difference D5 (probe P4): a batch drops the untouched trailing empty items of a list',
    schema: listOfStrings({ type: 'string' }, { omitTrailingEmpty: true }),
    load: { list: ['a', null] },
    steps: [
      { set: '/a', value: '2' },
      { set: '/b', value: '3' },
    ],
    probes: ['value /list', 'find /list/1'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /list': ['a', null], 'find /list/1': true },
  },
  {
    id: 'batched-writes/write-into-a-position-the-output-omits',
    origin:
      'batch difference D6 (probe P5): a write into a list the output omits turns the list into an object',
    schema: listOfStrings({ type: 'string' }, { omitTrailingEmpty: true }),
    load: { list: [null, null] },
    steps: [
      { set: '/list/1', value: 'b' },
      { set: '/a', value: '2' },
    ],
    probes: ['value /list'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /list': [null, 'b'] },
  },
  {
    id: 'batched-writes/reference-to-a-shrunk-position',
    origin:
      'batch difference D7 (probe P6): a reference whose position an earlier write removed writes again',
    schema: listOfStrings({ type: 'string' }),
    load: { list: ['a', 'b'] },
    hold: { item1: '/list/1' },
    steps: [
      { set: '/list', value: [] },
      { set: '/list', value: ['x', 'y'] },
      { setHeld: 'item1', value: 'z' },
    ],
    probes: ['value /list', 'detached item1', 'reports'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: {
      'value /list': ['x', 'y'],
      'detached item1': true,
      reports: [DETACHED_WRITE],
    },
  },
  {
    id: 'batched-writes/reset-barrier-revives-a-removed-reference',
    origin:
      'batch evaluation G5 (base defect): a subtree reset drops the mark that retired a reference',
    schema: listOfStrings({ type: 'string' }),
    load: { list: ['a', 'b'] },
    hold: { item1: '/list/1' },
    steps: [
      { set: '/list', value: ['p'] },
      { set: '/a', value: 'x' },
      { reset: '/list' },
      { setHeld: 'item1', value: 'Z' },
    ],
    probes: ['value /list', 'detached item1', 'reports'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: {
      'value /list': ['a'],
      'detached item1': true,
      reports: [DETACHED_WRITE],
    },
  },
  {
    id: 'batched-writes/reset-barrier-loads-the-cut-snapshot',
    origin:
      'batch evaluation G3 (base defect): a subtree reset loads the snapshot tail an earlier write cut',
    schema: listOfStrings({ type: 'string' }),
    load: { list: ['a', 'b'], a: 'a0' },
    steps: [
      { set: '/a', value: '1' },
      { set: '/list', value: ['p'] },
      { reset: '/list' },
      { append: '/list', value: 'r' },
      { set: '/b', value: '2' },
    ],
    probes: ['value /list', 'updater'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /list': ['a', 'r'], updater: [['a']] },
  },
  {
    id: 'batched-writes/regrown-list-aligns-the-load-snapshot',
    origin:
      'batch design open point 6 (base defect): a batch aligns the load snapshot to the net item count, not to each write',
    schema: listOfStrings({ type: 'string' }),
    load: { list: ['a', 'b'] },
    steps: [
      { set: '/list', value: ['p'] },
      { set: '/list', value: ['p', 'q', 'r'] },
      { close: true },
      { reset: '/list' },
    ],
    probes: ['value /list'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /list': ['a', null, null] },
  },
  {
    id: 'batched-writes/merge-replaces-an-array-of-objects',
    origin:
      'batch difference D8 (probe P7) and batch design T6: Merge replaces an array whole in both routes',
    schema: {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { a: { type: 'string' }, b: { type: 'string' } },
          },
        },
        z: { type: 'string' },
      },
    },
    load: { list: [{ a: '1', b: '2' }] },
    steps: [
      { set: '', value: { list: [{ a: 'x' }] }, merge: true },
      { set: '/z', value: '2' },
    ],
    probes: ['value /list'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /list': [{ a: 'x' }] },
  },
  {
    id: 'batched-writes/merge-reads-a-non-enumerable-declared-key',
    origin:
      'batch difference D9 (probe P8) and batch design section 4 item 7: a non-enumerable declared key',
    schema: {
      type: 'object',
      properties: {
        o: {
          type: 'object',
          properties: {
            a: { type: 'string' },
            list: { type: 'array', items: { type: 'string' } },
          },
        },
        x: { type: 'string' },
      },
    },
    load: { o: { a: 'A', list: ['a', 'b'] } },
    steps: [
      { set: '/o', value: { a: 'B' }, hidden: { list: [] }, merge: true },
      { set: '/x', value: '2' },
    ],
    probes: ['value /o/a', 'value /o/list'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /o/a': 'B', 'value /o/list': [] },
  },
  {
    id: 'batched-writes/null-host-released-by-a-union-child',
    origin:
      'batch evaluation W6n (prototype regression): a union child write releases a null host',
    schema: {
      type: 'object',
      properties: {
        o: {
          type: 'object',
          nullable: true,
          properties: {
            a: { type: 'string' },
            u: { type: ['string', 'number'] },
          },
        },
        z: { type: 'string' },
      },
    },
    load: { o: null },
    steps: [
      { set: '/o/u', value: 5 },
      { set: '/z', value: 'z1' },
    ],
    probes: ['value /o'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /o': { u: 5 } },
  },
  {
    id: 'batched-writes/null-host-kept-by-an-inactive-candidate-merge',
    origin:
      'batch prototype round four W3 (prototype regression, batch decision 14): a Merge supplying an inactive candidate creates the object at its null ancestor',
    schema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        o: {
          type: 'object',
          nullable: true,
          properties: {
            a: { type: 'string' },
            c: { type: 'string', controls: { active: '../../flag' } },
          },
        },
        z: { type: 'string' },
      },
    },
    load: { flag: false, o: null },
    steps: [
      { set: '', value: { o: { c: 'v' } }, merge: true },
      { set: '/z', value: 'z1' },
    ],
    probes: ['value /o'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: { 'value /o': {} },
  },
  {
    id: 'batched-writes/context-change-after-marks',
    origin:
      'batch difference D22 and batch evaluation G7: a context change inside a batch overtakes the earlier marks',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'string' },
        g: { type: 'string', controls: { active: '@.open' } },
        list: { type: 'array', items: { type: 'string' } },
      },
    },
    load: { a: 'a0', g: 'g0', list: ['x', 'y'] },
    context: { open: true },
    steps: [
      { set: '/a', value: 'a1' },
      { set: '/list', value: ['p'] },
      { set: '/g', value: 'g1' },
      { context: { open: false } },
      { note: 'after' },
    ],
    probes: ['value /a', 'value /list', 'inactive /g'],
    modes: ['sequential', 'batch'],
    state: 'expected',
    expected: {
      'after: value /a': 'a1',
      'after: value /list': ['p'],
      'after: inactive /g': ['g1'],
      'value /a': 'a1',
      'value /list': ['p'],
      'inactive /g': ['g1'],
    },
  },
  {
    id: 'batched-writes/out-of-range-remove-in-a-batch',
    origin:
      'gate-binding oracle (ten seeds recorded as known): an out-of-range remove inside a batch writes null into the remaining item',
    schema: {
      type: 'object',
      properties: { arr: { type: 'array', items: { type: 'string' } } },
    },
    load: { arr: [''] },
    steps: [{ remove: '/arr', index: 1 }],
    probes: ['output /arr/0'],
    modes: ['sequential', 'batch', 'fresh'],
    state: 'known',
    expected: { 'output /arr/0': undefined },
    difference:
      'The unfilled output position is represented by null in each operation form.',
    known: {
      sequential: { 'output /arr/0': null },
      batch: { 'output /arr/0': null },
      fresh: { 'output /arr/0': null },
    },
  },
  {
    id: 'batched-writes/find-sees-the-last-commit',
    origin:
      'batch difference D11 (probe P10) and batch design B4: A read inside the batch sees the array installed by the preceding write',
    schema: listOfStrings({ type: 'string' }),
    load: { list: ['a'] },
    steps: [{ set: '/list', value: ['a', 'b'] }, { note: 'inside' }],
    probes: ['find /list/1', 'value /list'],
    modes: ['batch'],
    state: 'expected',
    expected: {
      'inside: find /list/1': true,
      'inside: value /list': ['a', 'b'],
      'find /list/1': true,
      'value /list': ['a', 'b'],
    },
  },
];
