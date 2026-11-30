import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { step } from '../../__tests__/step-reference/step';
import { WriteOption } from '../../types/value';
import {
  dispatchContextChange,
  dispatchMount,
  dispatchSetValue,
} from '../../write';
import { readFormState } from '../publish/utils/record/readFormState';
import * as priorSettlement from '../utils/settlement/finishSettlement';

it('commits a context change through one operation and preserves an equal context reference', () => {
  const schema = {
    type: 'object',
    properties: {
      shown: {
        type: 'string',
        default: 'born',
        controls: { active: '@.show === true' },
      },
      derived: { type: 'string', controls: { derived: '@.label' } },
    },
  } as const;
  const { root } = createDispatchTree(schema);
  dispatchMount(root, {});
  const before = step(schema, undefined, { kind: 'load', value: {} });
  const finish = vi.spyOn(priorSettlement, 'finishSettlement');
  try {
    const context = { show: true, label: 'after' };
    const expected = step(schema, before.state, {
      kind: 'context',
      value: context,
    });
    dispatchContextChange(root, context);
    expect(root.__outputValue__).toEqual(expected.readings.get('')?.output);
    expect(root.__childrenByName__?.shown?.__value__).toBe('born');
    const committed = readFormState(root);
    dispatchContextChange(root, { ...context });
    expect(readFormState(root)).toStrictEqual(committed);
    expect(root.runtime.context).toBe(context);
    expect(finish).not.toHaveBeenCalled();
  } finally {
    finish.mockRestore();
  }
});

it('consumes a suppressed context edge in the field lifetime’s memory', () => {
  const schema = {
    type: 'object',
    properties: {
      target: { type: 'string', controls: { derived: '@.label' } },
      unrelated: { type: 'string' },
    },
  } as const;
  const { root, runtime } = createDispatchTree(schema);
  const initial = { label: 'old' };
  runtime.context = initial;
  const value = { target: 'manual' };
  dispatchSetValue(root, value, WriteOption.DisableAutomaticWrites);
  const before = step(schema, undefined, {
    kind: 'load',
    value,
    context: initial,
    automatic: 'off',
  });
  runtime.disableAutomaticWrites = true;
  const next = { label: 'new' };
  const reference = step(schema, before.state, {
    kind: 'context',
    value: next,
    automatic: 'off',
  });
  dispatchContextChange(root, next);
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  expect(
    readFormState(root).memory.flatMap(({ value }) =>
      value.derivedKey ? [value.derivedKey.inputs] : [],
    ),
  ).toEqual(
    [...reference.state.memory.keys.values()].map(({ inputs }) => inputs),
  );
  const unrelated = root.__childrenByName__?.unrelated;
  if (!unrelated) throw Error('Expected an unrelated live field');
  dispatchSetValue(unrelated, 'later');
  expect(root.__childrenByName__?.target?.__value__).toBe('manual');
});
