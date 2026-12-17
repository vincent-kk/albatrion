import { getValue } from '@winglet/json/pointer';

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
  const replacements = new Map<string, readonly ['departure', 'entry']>();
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
    if (event.children !== undefined) {
      const children = event.children ?? [];
      const previous = left?.children ?? [];
      for (const removed of previous)
        if (!children.includes(removed)) membership.add(removed);
      for (const child of children)
        if (
          !previous.includes(child) ||
          before.get(child)?.node !== after.get(child)?.node
        )
          membership.add(child);
    }
  }
  const previousOutput = before.get('')?.output;
  const committedOutput = after.get('')?.output;
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    const left = before.get(path);
    const right = after.get(path);
    const structural = [...membership].some(
      (child) => path === child || path.startsWith(child + '/'),
    );
    if (structural && Boolean(left) !== Boolean(right)) liveness.add(path);
    if (!left) continue;
    const replaced =
      right &&
      left.node !== right.node &&
      (structural || movement.has(left.node) || movement.has(right.node));
    if (replaced) {
      replacements.set(path, ['departure', 'entry']);
      if (!same(left.types, right.types)) types.add(path);
    }
    if (
      (liveness.has(path) || replaced || movement.has(left.node)) &&
      (!same(left.value, right?.value) ||
        !same(
          getValue(previousOutput, path),
          right && getValue(committedOutput, path),
        ))
    )
      value.add(path);
  }
  return { values: value, types, liveness, replacements };
}
