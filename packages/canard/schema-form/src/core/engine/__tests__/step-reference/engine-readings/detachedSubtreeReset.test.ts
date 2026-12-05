import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormWarningCode } from '@/schema-form/errors';

it.each(['outside the batch', 'inside the batch', 'by inactive path'] as const)(
  'leaves the retained subtree unchanged when reset is addressed %s after its departure',
  (addressing) => {
    const { root, reports } = startSceneRun(
      {
        schema: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            target: {
              type: 'object',
              properties: { child: { type: 'string' } },
              controls: { active: '../on === true' },
            },
          },
        },
      },
      { on: true, target: { child: 'load' } },
    );
    const on = root.find('/on');
    const target = root.find('/target');
    const child = root.find('/target/child');
    if (!on || !target || !child) throw new Error('Expected a live subtree');
    child.setValue('edited');

    if (addressing === 'inside the batch')
      root.batch(() => {
        on.setValue(false);
        expect(() => target.resetSubtree()).not.toThrow();
        expect(root.find('/target')).toBeNull();
      });
    else {
      on.setValue(false);
      expect(root.find('/target')).toBeNull();
      if (addressing === 'by inactive path')
        expect(() => root.find('/target')?.resetSubtree()).not.toThrow();
      else expect(() => target.resetSubtree()).not.toThrow();
    }

    expect(root.outputValue).toEqual({ on: false });
    expect(root.inactiveValues).toEqual([
      { path: '/target/child', value: 'edited' },
    ]);
    expect(root.defaultValue).toEqual({ on: true, target: { child: 'load' } });
    expect(reports.map(({ code }) => code)).toEqual(
      addressing === 'by inactive path' ? [] : [FormWarningCode.DetachedNodeWrite],
    );
    on.setValue(true);
    expect(root.find('/target/child')?.value).toBe('edited');
  },
);
