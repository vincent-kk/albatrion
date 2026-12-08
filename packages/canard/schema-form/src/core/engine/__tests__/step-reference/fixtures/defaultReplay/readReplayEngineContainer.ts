/**
 * Recognize actual replay-channel containers by their role in the settlement graph.
 * @param value - Object reached from a raw settlement channel
 * @param origin - Raw observation path, with occurrence and register boundaries
 * @returns Whether the engine uses this reference as one of its own containers
 */
export function readReplayEngineContainer(value: object, origin: string): boolean {
  if (/^step \d+ (view|solved|outcome)$/.test(origin)) return true;
  if (/(?:^|\.)(?:__bindings__|__rows__|__registers__)(?:\.|$)/.test(origin)) {
    const structuralKey = ['fields', 'instancesBySlot', 'bindings', 'rank', 'readings', 'key', 'inputs',
      'formula', 'decisions', 'cell', 'proof', '__registers__', '__rows__', '__bindings__'].some(
      key => origin.endsWith('.' + key));
    if (structuralKey) return true;
  }
  return /(?:^|\.)(?:fields|instancesBySlot|terminalSources|loadTypes|activeSlots|liveInstances)$/.test(origin)
    && (value instanceof Map || value instanceof Set);
}
