// Setup of the contract suite (plan-3 section 6): frame invariants of an operation outcome, written against the
// contract's types alone. Nothing here imports the computing part or the publisher.
import assert from 'node:assert/strict';

import type { FormEngine, OccurrenceRef, Reading } from '../../structures/contract/types/formEngine';
import type { SettledOutcome } from '../../structures/contract/types/operationOutcome';

/** Every live lifetime's reading, walked from the root through `childRefs`. */
export type Snapshot = ReadonlyMap<OccurrenceRef, Reading>;

/** Walk the live lifetimes of an engine at its last boundary. */
export function takeSnapshot(engine: FormEngine): Snapshot {
  const out = new Map<OccurrenceRef, Reading>();
  const pending = [engine.rootRef];
  for (let ref = pending.pop(); ref !== undefined; ref = pending.pop()) {
    const reading = engine.read(ref);
    if (!reading) continue;
    out.set(ref, reading);
    pending.push(...(reading.childRefs ?? []));
  }
  return out;
}

/** Structural equality of two values, written for the suite (containers by own keys, leaves by Object.is). */
function isEqualValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length
    && keys.every((key) => isEqualValue((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]));
}

/** Whether two readings agree in every member but `segments`: contract objects by identity, the rest by value. */
export function isEqualReading(left: Reading, right: Reading): boolean {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  keys.delete('segments');
  for (const key of keys) {
    const innerKey = (left as unknown as Record<string, unknown>)[key];
    const nextKey = (right as unknown as Record<string, unknown>)[key];
    if (key === 'edge' || key === 'selections' || key === 'conflict' || key === 'typedEdge' ? innerKey !== nextKey : !isEqualValue(innerKey, nextKey)) return false;
  }
  return true;
}

/**
 * The frame invariants of one settled outcome (plan-3 section 6 `expectFrame`, for lifetimes that do not move): an
 * arrival is live after and was not before; a departure is not live after; every lifetime live on both sides is in
 * `readingChanges` exactly when its reading differs; a lifetime that began is an arrival; `boundary: 'none'` carries no
 * reading or layout change.
 */
export function expectFrame(before: Snapshot, after: Snapshot, outcome: SettledOutcome): void {
  for (const ref of outcome.arrivals) assert.ok(after.has(ref) && !before.has(ref), `arrival ${ref} is live after only`);
  for (const { ref } of outcome.departures) assert.ok(!after.has(ref), `departure ${ref} is not live after`);
  for (const ref of after.keys()) if (!before.has(ref)) assert.ok(outcome.arrivals.includes(ref) || outcome.resumptions.includes(ref), `lifetime ${ref} began unlisted`);
  const listed = new Set(outcome.readingChanges);
  for (const [ref, reading] of after) {
    const previous = before.get(ref);
    if (!previous) continue;
    const differs = !isEqualReading(previous, reading);
    assert.equal(listed.has(ref), differs, `lifetime ${ref} at /${reading.segments.join('/')}: listed ${listed.has(ref)}, differs ${differs}`);
  }
  if (outcome.boundary !== 'none') return;
  assert.equal(after.size, before.size, 'boundary none keeps the layout');
  for (const [ref, reading] of after) assert.ok(before.get(ref) === reading || isEqualReading(before.get(ref)!, reading), `boundary none: ${ref} changed`);
}
