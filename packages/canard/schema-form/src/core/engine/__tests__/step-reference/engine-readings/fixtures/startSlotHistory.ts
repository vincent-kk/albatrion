import { expect } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { FieldNode } from '@/schema-form/core/surface';

import { restateVacantItems } from '../../../fixtures/restateVacantItems';
import { step } from '../../step';
import type { Result, Schema, Settlement } from '../../types';

/**
 * Mount independently and compare every committed public reading and surviving lifetime.
 * @param schema - Shared authored schema.
 * @param value - Whole-form load input.
 * @returns Mounted public form and a driver that compares each member operation.
 */
export function startSlotHistory(schema: Schema, value: unknown) {
  const { root, reports } = startSceneRun({ schema }, value);
  let result = step(schema, undefined, { kind: 'load', value });
  let previous = new Map<number, FieldNode>();
  const compare = (reading: Result) => {
    const readings = restateVacantItems(reading.readings);
    expect(root.outputValue).toEqual(readings.get('')?.output);
    const current = new Map<number, FieldNode>();
    for (const [path, field] of readings) {
      const node = path === '' ? root : root.find(path);
      if (!field.isLive) {
        expect(node, path).toBeNull();
        continue;
      }
      if (!node) throw new Error('Expected a live field at ' + path);
      expect(node.type, path).toBe(field.nodeType);
      expect(node.value, path).toEqual(field.value);
      const survivor = previous.get(field.instance);
      if (survivor) expect(node, path).toBe(survivor);
      current.set(field.instance, node);
    }
    previous = current;
  };
  compare(result);
  return {
    root,
    reports,
    reference: () => result,
    advance: (operation: Settlement, apply: () => void) => {
      apply();
      result = step(schema, result.state, operation);
      compare(result);
    },
  };
}
