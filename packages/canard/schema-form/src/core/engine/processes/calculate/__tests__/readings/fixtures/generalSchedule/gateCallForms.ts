import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';

/** A schedule fixture can exercise the absence of an installed validator. */
interface GateCallForm extends ProbeForm {
  /** Mount without a validator so the authored if has no callable guard. */
  readonly withoutValidator?: true;
}

/** Histories that exercise distinct inputs to the frozen gate call rule. */
export const gateCallForms: readonly GateCallForm[] = [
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
    name: 'a gate retries on unrelated writes and recomputes after a throw with restored inputs',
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
      { path: '/mode', value: 'on' },
    ],
  },
  {
    name: 'a whole-host type guard excludes a context-derived child',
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
    name: 'a whole-host guard without a type effect reads a context-derived child',
    schema: {
      type: 'object',
      properties: {
        derived: { type: 'number', controls: { derived: '@.value' } },
      },
      if: { $ref: '#/$defs/positive' },
      then: { title: 'On' },
      else: { title: 'Off' },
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
  {
    name: 'an authored if has no guard in a mount without a validator',
    withoutValidator: true,
    schema: {
      type: 'object',
      properties: { on: { type: 'boolean' }, value: { type: 'number', default: 2 } },
      if: { properties: { on: { const: true } } },
      then: { properties: { value: { minimum: 1 } } },
      else: { properties: { value: { maximum: 0 } } },
    },
    data: { on: false },
    operations: [{ path: '/on', value: true }],
  },
  {
    name: 'the live type target reads raw while another gate reads publication',
    schema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        p: { type: ['string', 'number'], controls: { active: '../enabled' } },
        published: { type: 'number', controls: { active: 'typeof ../p === "string"' } },
      },
      allOf: [{
        controls: { active: 'typeof ./p === "string"' },
        properties: { p: { type: 'number' } },
      }],
    },
    data: { enabled: true, p: '', published: 3 },
    operations: [
      { path: '/p', value: '7' },
      { path: '/enabled', value: false },
      { path: '/enabled', value: true },
      { path: '/p', value: 5 },
    ],
  },
  {
    name: 'an enclosing contribution suppresses and readmits a successful condition',
    schema: {
      type: 'object',
      properties: { enabled: { type: 'boolean' }, mode: { type: 'string' } },
      allOf: [{
        controls: { active: './enabled' },
        allOf: [{
          controls: { active: '@.permit(./mode)' },
          properties: { branch: { type: 'number', default: 3 } },
        }],
      }],
    },
    data: { enabled: true, mode: 'on' },
    context: { permit: (value: unknown) => value === 'on' },
    operations: [
      { path: '/enabled', value: false },
      { path: '/enabled', value: true },
      { path: '/enabled', value: false },
      { path: '/mode', value: 'off' },
      { path: '/enabled', value: true },
      { path: '/mode', value: 'on' },
      { kind: 'context', value: { permit: (value: unknown) => value === 'off' } },
    ],
  },
];
