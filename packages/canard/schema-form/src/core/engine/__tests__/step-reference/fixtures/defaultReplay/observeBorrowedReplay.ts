import { replayObserver } from './defaultReplayObserver';

/**
 * Record a borrowed producer hit and distinguish the deferred test observation.
 * @param pointer - Exact occurrence opened by the borrowed-reading producer
 */
export function observeBorrowedReplay(pointer: string): void {
  const late = replayObserver.current?.late;
  late?.observedBorrowed.add(pointer);
  late?.readingStage?.add(pointer);
}
