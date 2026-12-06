import { expect } from 'vitest';

import { compareCompiledEvaluations } from './compareCompiledEvaluations';
import type { runDefaultReplay } from './runDefaultReplay';

/**
 * Compare what a consumer receives, object identity included, with the frozen base: the properties and object
 * getters of every node ever created, every listener payload, the root outputs, every report record and thrown error,
 * every call of an authored function or validator member (the author receives it), the results of engine-compiled
 * expressions (compareCompiledEvaluations), and whether each outcome published the previous view
 * (`publishRecordOutcome.ts:78` reads `published === previous` to decide whether consumers are notified).
 * @param current - Replay through the current mounted engine
 * @param frozen - Replay through the frozen U4 pipeline
 * @param scene - Diagnostic label for the particular schema and load
 */
export function compareHandedOut(
  current: ReturnType<typeof runDefaultReplay>,
  frozen: ReturnType<typeof runDefaultReplay>,
  scene: string,
): void {
  expect.soft(current.handedOut.nodes, `${scene} · node properties by identity`).toStrictEqual(
    frozen.handedOut.nodes,
  );
  expect.soft(current.handedOut.payloads, `${scene} · listener payloads by identity`).toStrictEqual(
    frozen.handedOut.payloads,
  );
  expect.soft(current.handedOut.outputs, `${scene} · root outputs by identity`).toStrictEqual(
    frozen.handedOut.outputs,
  );
  expect.soft(current.handedOut.errors, `${scene} · reports and thrown errors by identity`).toStrictEqual(
    frozen.handedOut.errors,
  );
  // An author observes each call of a function they wrote: the exact list, arguments numbered by identity.
  expect.soft(current.handedOut.calls, `${scene} · authored function calls by identity`).toStrictEqual(
    frozen.handedOut.calls,
  );
  compareCompiledEvaluations(current.handedOut.evaluations, frozen.handedOut.evaluations, scene);
  expect.soft(current.publishedIsPrevious, `${scene} · published is the previous view`).toStrictEqual(
    frozen.publishedIsPrevious,
  );
}
