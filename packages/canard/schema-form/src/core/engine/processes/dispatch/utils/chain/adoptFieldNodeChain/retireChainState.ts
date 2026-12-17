import type { FieldNodeRuntime } from '../../../../../structures/record';

/**
 * Point a retired tree at its replacement and leave it no chain, queue or undelivered warning.
 * @param previous - Runtime of the retired tree
 * @param nextRoot - Root that owns the chain from now on
 */
export const retireChainState = <Self>(
  previous: FieldNodeRuntime<Self>,
  nextRoot: Self,
): void => {
  previous.adoptedRoot = nextRoot;
  previous.entryDepth = 0;
  previous.batchDepth = 0;
  previous.pendingPublication = undefined;
  if (previous.inputEmissions !== undefined) previous.inputEmissions = undefined;
  previous.visitDepth = 0;
  previous.visitBatchEntry = undefined;
  previous.deliveries = undefined;
  previous.queuedNonSettleEvents = undefined;
  previous.hasStateChanged = undefined;
  previous.chainOccurrences = undefined;
  previous.enclosingChain = undefined;
  previous.pendingWarningRecords = undefined;
  previous.warningKeysByPath = undefined;
};
