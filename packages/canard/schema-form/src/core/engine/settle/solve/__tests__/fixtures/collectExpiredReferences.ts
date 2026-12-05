import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

/**
 * Check collection outside the job that created the weak references.
 * @param samples - Weak-only observation handles for otherwise unreachable objects
 * @returns Whether each sampled target still exists after repeated garbage collection.
 */
export async function collectExpiredReferences(samples: readonly (readonly WeakRef<object>[])[]) {
  setFlagsFromString('--expose_gc');
  const collect: unknown = runInNewContext('gc');
  if (typeof collect !== 'function') throw new Error('Missing forced collection');
  for (let turn = 0; turn < 4; turn++) {
    await new Promise<void>((resolve) => setImmediate(resolve));
    collect();
  }
  return samples.map((sample) => sample.map((reference) => reference.deref() !== undefined));
}
