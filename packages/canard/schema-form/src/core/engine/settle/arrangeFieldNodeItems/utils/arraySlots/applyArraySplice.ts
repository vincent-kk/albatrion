import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { visitFieldNodes } from '../../../../navigation';
import type { FieldNodeRecord } from '../../../../record';
import {
  captureFieldNodeChange,
  updateFieldNodeNameAndPath,
} from '../../../../record';
import type {
  ArraySpliceProof,
  SettlementContext,
} from '../../../types/settlement';
import { createChildNode } from '../../../utils/compute/createChildNode';
import { captureDetachedFieldNodeReads } from '../../../utils/detached/captureDetachedFieldNodeReads';
import { markWrite } from '../../../utils/input/markWrite';
import { getLoadValue } from '../../../utils/loadValues/getLoadValue';
import { setLoadValue } from '../../../utils/loadValues/setLoadValue';
import { prunePerishedPaths } from '../../../utils/transition/prunePerishedPaths';
import { queueValidationIssueMoves } from '../../../utils/validation/queueValidationIssueMoves';
import type { ArrayPathMove } from '../../types/pathMoves';
import { rekeyArrayRuntimePaths } from '../rekey/rekeyArrayRuntimePaths';

/**
 * Apply an admitted middle remove or insert by cutting at the edited position and splicing only the tail.
 * Positions before `proof.index` keep their nodes, keys, source, load-snapshot slots and children-by-name entries, and are never read.
 * Mutates `host.__childrenByName__` in place; the tail items shift by one position and are renamed in the general path's order.
 * Admission proved the blueprint ungated, so no gate is removed or registered here.
 * Renamed tail descendants are re-published and marked changed but not scheduled for recalculation: no value or selection of a static blueprint reads a position.
 * @param host - Live static branch array admitted by prepareArraySplice
 * @param proof - Admitted splice: the edited position, and for an insert its entry and value slot
 * @param context - Settlement receiving the general path's lifecycle and path-change facts; only the host and an inserted item are dirty
 * @returns Committed value of the removed position; undefined for an insert
 */
export const applyArraySplice = <Self extends FieldNodeRecord<Self>>(
  host: Self,
  proof: ArraySpliceProof<Self>,
  context: SettlementContext<Self>,
): unknown => {
  const { count, index, entry } = proof;
  const length = entry ? count + 1 : count - 1;
  const items: Dictionary<Self> =
    host.__childrenByName__ ?? Object.create(null);
  const previous = host.children ?? [];
  const removedItem = entry ? undefined : items['' + index];
  const removedValue = removedItem?.__value__;
  const slot = proof.plan.slots[0];
  const value = slot && 'value' in slot ? slot.value : undefined;
  const inserted = entry ? createChildNode(host, entry) : undefined;
  const snapshot = getLoadValue(host.runtime.loadSnapshot, host.path);
  const oldSnapshot = isArray(snapshot) ? snapshot : [];
  const nextSnapshot: unknown[] = new Array(length);
  for (let position = 0; position < index; position++)
    nextSnapshot[position] = oldSnapshot[position];
  const children = previous.slice(0, index);
  const moves: ArrayPathMove[] = [];
  if (inserted) {
    nextSnapshot[index] = value;
    children.push(inserted);
    for (let position = index; position < count; position++) {
      nextSnapshot[position + 1] = oldSnapshot[position];
      children.push(previous[position]);
      moves.push({
        previous: appendSegment(host.path, position),
        current: appendSegment(host.path, position + 1),
      });
    }
    for (let position = count; position > index; position--)
      items['' + position] = items['' + (position - 1)];
    items['' + index] = inserted;
  } else {
    moves.push({ previous: appendSegment(host.path, index) });
    for (let position = index + 1; position < count; position++) {
      nextSnapshot[position - 1] = oldSnapshot[position];
      children.push(previous[position]);
      moves.push({
        previous: appendSegment(host.path, position),
        current: appendSegment(host.path, position - 1),
      });
      items['' + (position - 1)] = items['' + position];
    }
    delete items['' + (count - 1)];
  }

  if (removedItem) {
    context.perishedNodes.add(removedItem);
    visitFieldNodes(
      removedItem,
      (departing) => {
        if (departing.__detachedReads__ === undefined)
          captureDetachedFieldNodeReads(departing, {
            outputValue: context.previousOutputValue,
            context: context.previousContext,
            schema: departing.__schema__.schema,
          });
      },
      { isOwned: true },
    );
    prunePerishedPaths(host.runtime, [removedItem.path]);
  }
  const issueOwners = rekeyArrayRuntimePaths(
    host.runtime,
    host.path,
    moves,
    index,
  );
  if (issueOwners) queueValidationIssueMoves(host.rootNode, issueOwners);

  for (
    let position = inserted ? index + 1 : index;
    position < length;
    position++
  ) {
    const item = items['' + position];
    const name = '' + position;
    visitFieldNodes(
      item,
      (descendant) => {
        const former = descendant.path;
        updateFieldNodeNameAndPath(
          descendant,
          descendant === item ? name : descendant.name,
          descendant === item ? host : descendant.__parent__,
        );
        context.pathChanges.push({
          node: descendant,
          previous: former,
          current: descendant.path,
        });
        // Not marked dirty: the static admission leaves no gate or expression that could read a position.
        context.changedNodes.add(descendant);
      },
      { isOwned: true },
    );
  }
  host.__itemCount__ = length;
  host.source = undefined;
  host.extras = undefined;
  host.__childrenByName__ = items;
  host.children = captureFieldNodeChange(host, 'children', children);
  context.arrayCounts.set(host, count);
  context.changedSource.add(host.path);
  context.changedNodes.add(host);
  context.dirtyPaths.add(host.path);
  context.shapeDirtyPaths.add(host.path);
  if (inserted) {
    context.enteredNodes.add(inserted);

    markWrite(inserted, value, context);
  }
  host.runtime.loadSnapshot = setLoadValue(
    host.runtime.loadSnapshot,
    host.path,
    nextSnapshot,
  );
  return removedValue;
};
