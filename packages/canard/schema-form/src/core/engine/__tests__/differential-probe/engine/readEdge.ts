import { type FieldNode, FieldNodeEventType } from '@/schema-form/core/surface';

import { same } from '../../step-reference/same';
import type { createEngine } from './createEngine';
import type { readPaths } from './readPaths';

/**
 * Read the edge through subscribed notifications at the beginning of the chain.
 * @param engine - Form and synchronous listener log.
 * @param before - Paths available for subscription before settlement.
 * @param after - Live paths at the final boundary.
 * @returns Sets of delivered path changes by public event kind.
 */
export function readEdge(
  engine: ReturnType<typeof createEngine>,
  before: ReturnType<typeof readPaths>,
  after: ReturnType<typeof readPaths>,
) {
  const value = new Set<string>();
  const types = new Set<string>();
  const liveness = new Set<string>();
  const membership = new Set<string>();
  const movement = new Set<FieldNode>();
  for (const event of engine.deliveries) {
    const left = before.get(event.path);
    const right = after.get(event.path);
    if (event.type & FieldNodeEventType.UpdateValue) value.add(event.path);
    if (
      event.type & FieldNodeEventType.UpdateJsonSchema &&
      left &&
      right &&
      !same(left.types, right.types)
    )
      types.add(event.path);
    if (event.type & FieldNodeEventType.UpdatePath) movement.add(event.node);
    if (event.children) {
      const previous = left?.children ?? [];
      for (const removed of previous)
        if (!event.children.includes(removed)) membership.add(removed);
      for (const added of event.children)
        if (!previous.includes(added)) membership.add(added);
    }
  }
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    if (
      before.has(path) !== after.has(path) &&
      [...membership].some(
        (child) => path === child || path.startsWith(child + '/'),
      )
    )
      liveness.add(path);
  }
  for (const [path, left] of before) {
    const right = after.get(path);
    if (
      (liveness.has(path) ||
        (left.node !== right?.node &&
          (movement.has(left.node) || (right && movement.has(right.node))))) &&
      (!same(left.value, right?.value) || !same(left.output, right?.output))
    )
      value.add(path);
  }
  return { values: value, types, liveness };
}
