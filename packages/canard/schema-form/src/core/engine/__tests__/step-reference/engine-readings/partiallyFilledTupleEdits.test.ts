import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { play } from '../play';
import { step } from '../step';

it.each([false, true])(
  'edits occupied positions in a short tuple with a declared tail (%s)',
  (declaresTail) => {
    const schema = {
      type: 'array',
      prefixItems: [{ type: 'string' }, { type: 'number' }],
      items: declaresTail ? { type: 'string' } : false,
    } satisfies JSONSchema;
    const { root } = startSceneRun({ schema }, []);
    if (!isArrayNode(root)) throw new Error('Expected a tuple');
    let reference = play(schema, []);
    expect(root.remove(0)).toBeUndefined();
    reference = step(schema, reference.state, {
      kind: 'remove',
      path: '',
      index: 0,
    });
    expect(reference.state.loadSnapshot).toEqual([]);

    expect(root.push('x')).toBe(1);
    reference = step(schema, reference.state, {
      kind: 'push',
      path: '',
      value: 'x',
    });
    expect(root.outputValue).toEqual(['x']);
    expect(reference.readings.get('')?.output).toEqual(['x']);
    expect(reference.state.loadSnapshot).toEqual(['x']);

    expect(root.insert(1, '6')).toBe(2);
    reference = step(schema, reference.state, {
      kind: 'insert',
      path: '',
      index: 1,
      value: '6',
    });
    expect(root.outputValue).toEqual(['x', 6]);
    expect(reference.readings.get('')?.output).toEqual(['x', 6]);
    expect(reference.state.loadSnapshot).toEqual(['x', '6']);
  },
);
