import type { EngineState } from '../../../../structures/state/types/engineState';
import { captureForm } from '../../../fixtures/captureForm';
import { listFree } from '../../../fixtures/captureForm/listFree';
import { listInactiveDifferences } from './utils/listInactiveDifferences';
import { listReaderDifferences } from './utils/listReaderDifferences';
import { listReadingDifferences } from './utils/listReadingDifferences';
import { listSettlementDifferences } from './utils/listSettlementDifferences';
import { listTreeDifferences } from './utils/listTreeDifferences';
import { listValueDifferences } from './utils/listValueDifferences';
import { readInstanceTree } from './utils/readInstanceTree';

/**
 * Make again everything a form derives and keeps between inputs, and compare it with what the form holds. The stored
 * values, the rows of the arrays, what is live and the compiled graph are taken as they are. Values and readings are
 * built by the engine's own functions from empty caches, so a defect of a full build is not seen here.
 * @param engineState - The engine state between two inputs; as it was after the call.
 * @returns One line per difference; none for a form that holds what it derives.
 */
export function listRebuildDifferences(engineState: EngineState): string[] {
  const state = engineState.state;
  if (!state) return [];
  const before = captureForm(engineState);
  const tree = readInstanceTree(state);
  const bare = {
    ...state,
    extrasSrc: state.extrasSrc.map(() => undefined),
    extrasList: state.extrasList.map(() => null),
  };
  return [
    ...listTreeDifferences(state, tree, listFree(state)),
    ...listReaderDifferences(state, tree),
    ...listValueDifferences(state, bare, tree),
    ...listReadingDifferences(engineState, bare),
    ...listInactiveDifferences(engineState, state, tree),
    ...listSettlementDifferences(engineState, tree, before),
  ];
}
