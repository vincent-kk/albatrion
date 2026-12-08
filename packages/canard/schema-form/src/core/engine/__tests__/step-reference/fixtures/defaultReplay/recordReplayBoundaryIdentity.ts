import { replayObserver } from './defaultReplayObserver';

/** Authored blueprint objects and the engine fallback that stands for caller context. */
export type ReplayBoundaryIdentity = 'blueprint node' | 'empty context';

/**
 * Record an exact identity at one of the authorized boundary producers.
 * @param role - The product object's authored or context role
 * @param value - The original producer reference
 * @returns The same value for the unchanged product write
 */
export function recordReplayBoundaryIdentity<T extends object>(role: ReplayBoundaryIdentity, value: T): T {
  replayObserver.current?.boundaryIdentity?.(role, value);
  return value;
}
