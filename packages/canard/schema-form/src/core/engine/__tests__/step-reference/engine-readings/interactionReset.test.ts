import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FieldNodeState } from '@/schema-form/core/engine/types/state';
import { FieldNodeEventType, SetValueOption } from '@/schema-form/core/surface';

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
