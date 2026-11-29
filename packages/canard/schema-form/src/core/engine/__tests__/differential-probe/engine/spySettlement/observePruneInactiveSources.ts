import { vi } from 'vitest';

const pruner = vi.hoisted((): { original?: unknown } => ({}));

vi.mock('../../../../settle/utils/slots/pruneInactiveSources', async (load) => {
  const original = await load<{ pruneInactiveSources: unknown }>();
  pruner.original = original.pruneInactiveSources;
  return original;
});

/**
 * Compare a prepared source writer with the original general pruner by identity.
 * @param candidate - Return value from source-pruning preparation.
 * @returns Whether the actual pruning path was selected.
 */
export function isPruneInactiveSources(candidate: unknown): boolean {
  if (pruner.original === undefined) throw new Error('Missing source pruner');
  return candidate === pruner.original;
}
