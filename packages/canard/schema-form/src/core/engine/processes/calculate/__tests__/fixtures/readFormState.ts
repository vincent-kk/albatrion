import type { FieldNodeRecord } from '../../../../structures/record';
import { readBoundEngine } from '../../structures/binding/utils/readBoundEngine';
import { listLiveReadings } from './listLiveReadings';

/**
 * Read the engine's load data and published form state at the current boundary.
 * @param root - A record of a prepared form.
 * @returns The observable boundary and the load source.
 */
export function readFormState<Self extends FieldNodeRecord<Self>>(root: Self) {
  const engine = readBoundEngine(root)?.engine;
  if (!engine) throw new Error('Expected a settlement binding');
  return {
    context: engine.context,
    loadSnapshot: engine.read(engine.rootRef)
      ? engine.readOriginal(engine.rootRef)
      : root.runtime.loadSnapshot,
    output: engine.rootOutput,
    readings: listLiveReadings(engine),
    inactive: engine.readInactiveEntries(engine.rootRef),
    get memory(): readonly { value: { derivedKey?: { inputs: readonly unknown[] } } }[] {
      throw new Error('Settlement observation unavailable: committed field memory');
    },
  };
}
