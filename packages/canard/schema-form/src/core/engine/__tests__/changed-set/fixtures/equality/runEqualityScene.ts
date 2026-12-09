import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot } from '../corpus/types';
import { requireAt } from '../corpus/writeAt';

/** One form of scene e: a schema, its load, the observed pointers and the writes after load. */
export interface EqualityScene {
  /** Unique name. */
  readonly name: string;
  /** Authored schema; `@.gate(…)` and `@.make(…)` are the context functions below. */
  readonly schema: Parameters<typeof mountForm>[0];
  /** Load input. */
  readonly value: unknown;
  /** Value `@.make(t)` returns for each `t`; a fresh value on every call. */
  readonly make?: (t: number) => unknown;
  /** Pointers whose published value, events and identity are recorded. */
  readonly observed: readonly string[];
  /** Writes after the load, as pointer and value. */
  readonly writes: readonly (readonly [string, unknown])[];
}

/** Lets publication and delivery finish before the next step. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Text of a value that keeps -0, NaN, holes, `undefined` entries and prototypes visible. */
export function describeValue(value: unknown): string {
  if (Object.is(value, -0)) return '-0';
  if (typeof value === 'number' || value === undefined || value === null)
    return String(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value !== 'object') return typeof value;
  if (Array.isArray(value)) {
    if (value.length > 8) return `array(${value.length})`;
    return `[${Array.from({ length: value.length }, (_, index) =>
      index in value ? describeValue(value[index]) : 'hole',
    ).join(',')}]`;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null)
    return value instanceof Date ? `Date(${value.getTime()})` : 'instance';
  const entries = Object.keys(value)
    .map((key) => `${key}:${describeValue(Reflect.get(value, key))}`)
    .join(',');
  return `${prototype === null ? 'null-proto' : ''}{${entries}}`;
}

/**
 * Mount a scene e form and record, after the load and after each write, every observed
 * pointer's published value, whether it is the object published before, and the delivery
 * types it received, plus the number of `@.gate` calls.
 * @param scene - Scene to run
 * @returns One line per observed pointer and step, then the gate calls per step
 */
export async function runEqualityScene(
  scene: EqualityScene,
): Promise<string[]> {
  const lines: string[] = [];
  let gateCalls = 0;
  const root: CorpusRoot = mountForm(scene.schema, scene.value, {
    gate: () => {
      gateCalls++;
      return true;
    },
    make: (t: number) => scene.make?.(t),
  });
  await tick();
  const deliveries = new Map<string, number[]>();
  const published = new Map<string, unknown>();
  for (const pointer of scene.observed) {
    const node = requireAt(root, pointer);
    deliveries.set(pointer, []);
    published.set(pointer, node.value);
    node.subscribe((event?: unknown) => {
      deliveries.get(pointer)!.push(Number(Reflect.get(Object(event), 'type')));
    });
  }
  lines.push(
    `load: ${scene.observed.map((pointer) => `${pointer} ${describeValue(published.get(pointer))}`).join('; ')}; gate calls ${gateCalls}`,
  );
  for (const [path, value] of scene.writes) {
    gateCalls = 0;
    requireAt(root, path).setValue(value);
    await tick();
    const observed = scene.observed.map((pointer) => {
      const current = requireAt(root, pointer).value;
      const identity = Object.is(current, published.get(pointer))
        ? 'same'
        : 'new';
      published.set(pointer, current);
      const types = deliveries.get(pointer)!.splice(0);
      return `${pointer} ${describeValue(current)} ${identity}, events [${types.join(',')}]`;
    });
    lines.push(
      `${path} <- ${describeValue(value)}: ${observed.join('; ')}; gate calls ${gateCalls}`,
    );
  }
  return lines;
}
