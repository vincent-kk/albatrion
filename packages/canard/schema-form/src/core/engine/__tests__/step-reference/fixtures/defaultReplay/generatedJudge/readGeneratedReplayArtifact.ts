import type { runDefaultReplay } from '../runDefaultReplay';

/**
 * Read the replay evidence without the internal identity maps or lookup functions.
 * @param replay - The reduced run whose outputs accompany a failure
 * @returns The frames, trace captures and deliveries for comparison
 */
export function readGeneratedReplayArtifact(replay: ReturnType<typeof runDefaultReplay>) {
  return {
    frames: replay.frames, solves: replay.solves, outcomes: replay.outcomes,
    output: replay.output, outputs: replay.outputs, handedOut: replay.handedOut,
    reports: replay.reports, thrown: replay.thrown, operationErrors: replay.operationErrors,
    publishedIsPrevious: replay.publishedIsPrevious, taint: replay.taint,
  };
}
