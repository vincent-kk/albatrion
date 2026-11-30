import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption, isArrayNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import {
  terminalContainers,
  terminalWriteForm,
} from '../fixtures/terminalContainers';

it.each(terminalContainers)(
  'holds and resets a terminal $name as one node',
  ({ field, child, initial, replacement }) => {
    const schema = terminalWriteForm(field, child);
    const { root, reports, thrownErrors } = startSceneRun(
      { schema },
      { field: initial, sibling: 1, trigger: false },
    );
    const terminal = root.find('/field');
    const trigger = root.find('/trigger');
    if (!terminal || !trigger) throw new Error('Expected both fields');
    expect(thrownErrors).toEqual([]);
    expect(reports).toEqual([]);
    expect(terminal.strategy).toBe('terminal');
    expect(terminal.children).toBeNull();
    expect(terminal.source).toEqual(initial);
    expect(terminal.value).toEqual(initial);
    expect(root.outputValue).toEqual({
      field: initial,
      sibling: 1,
      trigger: false,
    });

    const target = '/field/' + child;
    expect(root.find(target)).toBeNull();
    root.find(target)?.setValue(11);
    expect(terminal.source).toEqual(initial);

    terminal.setValue(replacement);
    expect(terminal.source).toEqual(replacement);
    terminal.resetSubtree();
    expect(terminal.source).toEqual(initial);

    root.setValue({ field: replacement }, SetValueOption.Merge);
    expect(terminal.source).toEqual(replacement);
    expect(root.outputValue).toEqual({
      field: replacement,
      sibling: 1,
      trigger: false,
    });

    expect(() => trigger.setValue(true)).toThrow(
      expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
    );
    expect(root.outputValue).toEqual({
      field: replacement,
      sibling: 1,
      trigger: true,
    });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      level: 'error',
      code: FormErrorCode.InjectTargetMissing,
      origin: 'write',
      path: target,
      details: { cause: target, sourcePath: '/trigger' },
    });

    terminal.resetSubtree();
    expect(terminal.source).toEqual(initial);
    expect(root.outputValue).toEqual({
      field: initial,
      sibling: 1,
      trigger: true,
    });
    expect(root.find(target)).toBeNull();
  },
);

it('writes a terminal array verb as whole data and resets to the original snapshot', () => {
  const { root, reports, thrownErrors } = startSceneRun(
    { schema: { type: 'array', options: { terminal: true } } },
    ['first'],
  );
  if (!isArrayNode(root)) throw new Error('Expected a terminal array');
  expect(root.push('appended')).toBe(2);
  expect(root.outputValue).toEqual(['first', 'appended']);
  expect(root.children).toBeNull();
  root.resetSubtree();
  expect(root.outputValue).toEqual(['first']);
  expect(reports).toEqual([]);
  expect(thrownErrors).toEqual([]);
});

it.each(terminalContainers)(
  'protects the supplied terminal $name from its whole default',
  ({ field, replacement, supplied }) => {
    const schema = { ...field, default: replacement };
    const loaded = startSceneRun({ schema }, supplied);
    expect(loaded.thrownErrors).toEqual([]);
    expect(loaded.root.source).toEqual(supplied);
    expect(loaded.root.outputValue).toEqual(supplied);
    const empty = startSceneRun({ schema }, undefined);
    expect(empty.thrownErrors).toEqual([]);
    expect(empty.root.source).toEqual(replacement);
    expect(empty.root.outputValue).toEqual(replacement);
  },
);
