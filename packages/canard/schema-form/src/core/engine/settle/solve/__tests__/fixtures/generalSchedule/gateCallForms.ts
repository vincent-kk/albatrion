import type { ProbeForm } from '../../../../../__tests__/differential-probe/types';

/** Histories that exercise distinct inputs to the frozen gate call rule. */
export const gateCallForms: readonly ProbeForm[] = [
  {
    name: 'two independent narrow guards with an unrelated default',
    schema: {
      type: 'object',
      properties: {
        a: {
          type: 'object',
          properties: { mode: { type: 'string' }, value: { type: 'number' } },
          if: { properties: { mode: { const: 'on' } }, required: ['mode'] },
          then: { properties: { value: { minimum: 2 } } },
        },
        b: {
          type: 'object',
          properties: { mode: { type: 'string' }, value: { type: 'number' } },
          if: { properties: { mode: { const: 'on' } }, required: ['mode'] },
          then: { properties: { value: { maximum: 4 } } },
        },
        other: { type: 'number', default: 3 },
      },
    },
    data: { a: { mode: 'on', value: 2 }, b: { mode: 'on', value: 3 } },
    operations: [
      { path: '/other', value: 4 },
      { path: '/a/mode', value: 'off' },
    ],
  },
  {
    name: 'a failing gate retries on unrelated writes and after a successful input',
    schema: {
      type: 'object',
      properties: {
        mode: { type: 'string' },
        gate: { type: 'number', controls: { active: '@.permit(../mode)' } },
        other: { type: 'number' },
      },
    },
    data: { mode: 'fail', gate: 3, other: 0 },
    context: {
      permit(value: unknown) {
        if (value === 'fail') throw new Error('gate failure');
        return value === 'on';
      },
    },
    operations: [
      { path: '/other', value: 1 },
      { path: '/mode', value: 'on' },
      { path: '/other', value: 2 },
      { path: '/mode', value: 'fail' },
    ],
  },
  {
    name: 'a context-derived published child changes a whole-host type guard',
    schema: {
      type: 'object',
      properties: {
        derived: { type: 'number', controls: { derived: '@.value' } },
      },
      if: { $ref: '#/$defs/positive' },
      then: { type: 'object' },
      $defs: {
        positive: {
          properties: { derived: { minimum: 1 } },
          required: ['derived'],
        },
      },
    },
    data: { derived: 0 },
    context: { value: 0 },
    operations: [
      { kind: 'context', value: { value: 2 } },
      { kind: 'context', value: { value: 0 } },
    ],
  },
  {
    name: 'a newly inserted writer moves its dependent chain ahead of an independent gate',
    schema: {
      type: 'object',
      properties: {
        head: { type: 'number', controls: { derived: '../middle + 1' } },
        independent: { type: 'number', controls: { active: '@.open' } },
        middle: { type: 'number', controls: { derived: '(../items/0 ?? 0) + 1' } },
        items: { type: 'array', items: { type: 'number', controls: { derived: '7' } } },
      },
    },
    data: { head: 2, independent: 2, middle: 1, items: [] },
    context: { open: true },
    operations: [
      { kind: 'insert', path: '/items', index: 0, value: 1 },
      { kind: 'insert', path: '/items', index: 0, value: 2 },
      { kind: 'remove', path: '/items', index: 0 },
    ],
  },
];
