import type { FieldNodeRecord } from '../../../../structures/record';
import { readBoundEngine } from '../../structures/binding/utils/readBoundEngine';
import { readEngineState } from './engineObservers';
import { listLiveReadings } from './listLiveReadings';
import { readFieldMemory } from './readFieldMemory';

/**
 * Read the engine's load data, its published form state and what its rules remember at the current boundary.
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
    output: engine.read(engine.rootRef)?.output,
    readings: listLiveReadings(engine),
    inactive: engine.readInactiveEntries(engine.rootRef),
    memory: readFieldMemory(engine),
    interactions: [...readEngineState(engine).interactions],
  };
}
