import { blueprint } from '../../../../../../../compile';
import type { CompiledGraph } from '../../../../../../structures/graph/types/compiledGraph';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import { buildGraphInput } from '../../../../../prepare/utils/buildGraphInput';
import { compileGraph } from '../../../../../prepare/utils/compileGraph';

/**
 * Compile a schema for the engine.
 * @param schema - The authored schema; the engine must serve it.
 * @returns The compiled graph, which several forms may share.
 */
export function compileForm(
  schema: Parameters<typeof blueprint>[0],
): CompiledGraph {
  const compiled = compileGraph(buildGraphInput(blueprint(schema)));
  if (typeof compiled === 'string') throw new Error('not served: ' + compiled);
  return compiled;
}

/**
 * Create the engine state `createCalculator` starts a form with, so a test can read the columns behind the contract.
 * @param compiled - The compiled graph.
 * @returns The engine state before the first operation.
 */
export function createEngineState(compiled: CompiledGraph): EngineState {
  const { contractGates, hasSourceDependentLayout } = compiled.graph;
  return {
    compiled,
    state: undefined,
    guard: undefined,
    readings: new Map(),
    sourcePairs: new Map(),
    assembled: new Map(),
    staleSources: new Set(),
    context: undefined,
    isSettling: false,
    interactions: new Map(),
    childLayouts:
      contractGates || hasSourceDependentLayout ? new Map() : undefined,
    inactive: contractGates
      ? { owners: new Map(), entriesByPath: new Map() }
      : undefined,
    refOf: [],
    refGen: [],
    idOf: new Map(),
    departed: [],
    nextRef: compiled.fields.length,
  };
}
