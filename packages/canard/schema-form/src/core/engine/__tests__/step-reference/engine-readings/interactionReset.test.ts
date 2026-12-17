import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeEventType,
  SetValueOption,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';

it('clears edited and touched at commit on a rising edge or a scoped load', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          clear: { type: 'boolean' },
          target: {
            type: 'string',
            controls: { resetInteraction: '../clear === true' },
          },
          other: { type: 'number' },
        },
      },
    },
    { clear: false, target: 'held' },
  );
  const target = root.find('/target');
  const clear = root.find('/clear');
  if (!target || !clear) throw new Error('expected base fields');
  const touched = {
    [FieldNodeState.Edited]: true,
    [FieldNodeState.Touched]: true,
  };
  target.setState(touched);
  const events: number[] = [];
  const mask = FieldNodeEventType.UpdateState | FieldNodeEventType.UpdateValue;
  target.subscribe(({ type }) => {
    if (type & mask) events.push(type & mask);
  });
  clear.setValue(true, SetValueOption.DisableAutomaticWrites);
  expect(events).toEqual([FieldNodeEventType.UpdateState]);
  expect([target.isEdited, target.isTouched, target.value]).toEqual([
    false,
    false,
    'held',
  ]);
  target.setState(touched);
  events.length = 0;
  root.find('/other')?.setValue(2);
  expect(events).toEqual([]);
  expect([target.isEdited, target.isTouched]).toEqual([true, true]);
  target.resetSubtree();
  expect([target.isEdited, target.isTouched, target.value]).toEqual([
    false,
    false,
    'held',
  ]);
  expect(events).toEqual([FieldNodeEventType.UpdateState]);
});

it('keeps a live field handle and clears interaction when reloading the root', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          target: { type: 'string', controls: { active: '../open === true' } },
        },
      },
    },
    { open: true, target: 'before' },
  );
  const open = root.find('/open');
  if (!open) throw new Error('Missing field /open');
  open.setValue(false);
  open.setValue(true);
  const target = root.find('/target');
  if (!target) throw new Error('Missing field /target');
  target.setState({
    [FieldNodeState.Edited]: true,
    [FieldNodeState.Touched]: true,
  });
  expect([target.isEdited, target.isTouched]).toEqual([true, true]);

  reloadFieldNodeForm(root, { open: true, target: 'after' });

  expect(root.find('/target')).toBe(target);
  expect([target.isEdited, target.isTouched, target.value]).toEqual([
    false,
    false,
    'after',
  ]);
});
