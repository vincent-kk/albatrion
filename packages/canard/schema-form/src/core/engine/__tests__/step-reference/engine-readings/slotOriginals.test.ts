import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption, isArrayNode } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';

import { replaceAt } from '../../fixtures/replaceAt';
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

/**
 * Histories where an array stands aside for another type and returns. The array keeps its source and its items, so a
 * reset finds the loaded item, where the step reference starts a new one without an original.
 */
const RETURNING_ITEMS: Readonly<Record<string, readonly [string, unknown]>> = {
  'ends the kept array item slot on admission of a different type': [
    '/x/0',
    'A',
  ],
  'ends array item slots when an ancestor changes type': ['/x/tags/0', 'A'],
};

it.each(slotOriginals)('$title', ({ title, schema, initial, steps }) => {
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
    const returning = RETURNING_ITEMS[title];
    const returns = 'twin' in member && returning?.[0] === member.path;
    const held = returns
      ? {
          ...member,
          twin: replaceAt(
            member.twin,
            returning[0].slice(1).split('/'),
            returning[1],
          ),
        }
      : member;
    advance(held, () => applyMember(root, member));
    if (!('twin' in member)) return;
    if (returns) {
      expect(root.find(member.path)?.value).toBe(returning[1]);
      return;
    }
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
