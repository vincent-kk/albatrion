import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption, isArrayNode } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';

import { type SlotHistory, slotOriginals } from '../fixtures/slotOriginals';
import type { Settlement } from '../types';
import { expectResetScope } from './fixtures/expectResetScope';
import { startSlotHistory } from './fixtures/startSlotHistory';

/**
 * Apply a history member through the public form surface.
 * @param root - Mounted form of the history.
 * @param member - Write, membership edit or reset at a live path.
 */
function applyMember(root: FieldNode, member: Settlement): void {
  if (!('path' in member)) throw new Error('Expected a path operation');
  const node = member.path === '' ? root : root.find(member.path);
  if (!node) throw new Error('Expected a live field at ' + member.path);
  if (!('kind' in member)) {
    node.setValue(
      member.value,
      member.merge ? SetValueOption.Merge : undefined,
    );
    return;
  }
  if (member.kind === 'reset') {
    node.resetSubtree();
    return;
  }
  if (!isArrayNode(node))
    throw new Error('Expected an array at ' + member.path);
  if (member.kind === 'push') node.push(member.value);
  else if (member.kind === 'insert') node.insert(member.index, member.value);
  else if (member.kind === 'remove') node.remove(member.index);
  else throw new Error('Unexpected array operation: ' + member.kind);
}

it.each(slotOriginals)('$title', ({ schema, initial, steps }) => {
  const twins = steps
    .flatMap<
      Exclude<SlotHistory['steps'][number], { kind: 'batch' }>
    >((operation) => ('kind' in operation && operation.kind === 'batch' ? operation.writes : [operation]))
    .flatMap((member) =>
      'twin' in member
        ? [[member, startSceneRun({ schema }, member.twin).root] as const]
        : [],
    );
  const fresh = new Map(twins);
  const twinDiffs: string[] = [];
  const { root, advance } = startSlotHistory(schema, initial);
  const apply = (
    member: Exclude<SlotHistory['steps'][number], { kind: 'batch' }>,
  ) => {
    advance(member, () => applyMember(root, member));
    if ('reading' in member && member.reading) {
      const { path, value } = member.reading;
      expect.soft(root.find(path)?.value, path).toEqual(value);
    }
    if (!('twin' in member)) return;
    const twin = fresh.get(member);
    if (!twin) throw new Error('Expected a fresh load');
    if ('value' in member) {
      expect.soft(root.find(member.path)?.value).toEqual(member.value);
      expect.soft(twin.find(member.path)?.value).toEqual(member.value);
    }
    for (const path of member.members ?? [member.path]) {
      try {
        expectResetScope(root, twin, path);
      } catch (error) {
        twinDiffs.push(`${path}: ${String(error)}`);
      }
    }
  };
  for (const operation of steps) {
    if ('kind' in operation && operation.kind === 'batch')
      root.batch(() => operation.writes.forEach(apply));
    else apply(operation);
  }
  expect(twinDiffs, 'scoped fresh-load twin').toEqual([]);
});
