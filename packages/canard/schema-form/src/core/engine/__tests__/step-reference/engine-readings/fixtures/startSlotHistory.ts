import { expect } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { FieldNode } from '@/schema-form/core/surface';
import {
  joinPointer,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import { expectOwnValue } from '../../../fixtures/expectOwnValue';
import { loadAfterReset, readAt } from '../../../fixtures/loadAfterReset';
import { restateVacantItems } from '../../../fixtures/restateVacantItems';
import {
  type WaveHistory,
  startWaveHistory,
} from '../../../fixtures/startWaveHistory';
import { step } from '../../step';
import type { Result, Schema, Settlement } from '../../types';

/**
 * Mount independently and compare every committed public reading with the wave reference. The step reference supplies the
 * node types and tells which nodes survive. The wave reference has no reset of a subtree, so a load of
 * the state the reset leaves judges the address from then on.
 * @param schema - Shared authored schema.
 * @param value - Whole-form load input.
 * @returns Mounted public form and a driver that compares each member operation.
 */
export function startSlotHistory(schema: Schema, value: unknown) {
  const { root, reports } = startSceneRun({ schema }, value);
  const load: Settlement = { kind: 'load', value };
  let result = step(schema, undefined, load);
  let waves: WaveHistory = startWaveHistory(schema, load);
  /** Where the wave reference judges: the whole form, or the address of the last reset. */
  let scope: readonly string[] = [];
  let previous = new Map<number, FieldNode>();
  const compare = (reading: Result) => {
    const readings = restateVacantItems(reading.readings);
    expect(readAt(root.outputValue, scope)).toEqual(
      readAt(waves.output(), scope),
    );
    const within = scope.length ? joinPointer(scope) + '/' : '';
    const live = new Map(
      waves.live().map((path) => [joinPointer(path.map(String)), path]),
    );
    const current = new Map<number, FieldNode>();
    for (const path of new Set([...readings.keys(), ...live.keys()])) {
      if (!(path + '/').startsWith(within)) continue;
      const node = path === '' ? root : root.find(path);
      const address = live.get(path);
      if (!address) {
        expect(node, path).toBeNull();
        continue;
      }
      if (!node) throw new Error('Expected a live field at ' + path);
      expectOwnValue(node.value, waves.read(address).own, path);
      const field = readings.get(path);
      if (!field?.isLive) continue;
      expect(node.type, path).toBe(field.nodeType);
      const survivor = previous.get(field.instance);
      if (survivor) expect(node, path).toBe(survivor);
      current.set(field.instance, node);
    }
    previous = current;
  };
  compare(result);
  let original = value;
  return {
    root,
    reports,
    reference: () => result,
    advance: (operation: Settlement, apply: () => void) => {
      const before = root.outputValue;
      if ('kind' in operation && operation.kind === 'load') {
        original = operation.value;
        scope = [];
      }
      apply();
      result = step(schema, result.state, operation);
      if ('kind' in operation && operation.kind === 'reset') {
        scope = parsePointerSegments(operation.path).map(String);
        const source = 'twin' in operation ? operation.twin : original;
        waves = startWaveHistory(schema, loadAfterReset(before, source, scope));
      }
      // A write through a lifetime that ended changes nothing.
      else if (!result.warnings?.includes('detached-write'))
        waves.submit(operation);
      compare(result);
    },
  };
}
