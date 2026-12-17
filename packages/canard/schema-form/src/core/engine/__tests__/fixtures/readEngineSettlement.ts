import type { FieldNode } from '@/schema-form/core/surface';

import type { Calculator } from '../../processes/calculate/structures/contract/types/calculator';
import { observeEngineOperations } from '../../processes/calculate/__tests__/fixtures/engineObservers';
import { listLiveReadings } from '../../processes/calculate/__tests__/fixtures/listLiveReadings';
import type { TestFieldNode } from '../../../__tests__/fixtures/testFieldNode';
import { isTestFieldNode } from '../../../__tests__/fixtures/testFieldNode';
import { readBoundEngine } from '../../processes/calculate/structures/binding/utils/readBoundEngine';

/** Captures the last successful reading map separately from diagnostic publication. */
const checkpoints = new WeakMap<Calculator, ReturnType<typeof readFields>>();
const diagnostics = new WeakSet<Calculator>();

observeEngineOperations((engine) => (outcome) => {
  if (outcome.kind !== 'settled' || outcome.boundary === 'none') return;
  if (outcome.boundary === 'final') {
    checkpoints.set(engine, readFields(engine));
    diagnostics.delete(engine);
  } else diagnostics.add(engine);
});

/** Read the mappings and checkpoints available to the native observation fixture. */
export function readEngineSettlement(root: FieldNode) {
  if (!isTestFieldNode(root)) throw new Error('Expected a field node record');
  const state = readBoundEngine<TestFieldNode>(root);
  if (!state) throw new Error('Expected a settlement binding');
  const { engine, binding } = state;
  const instances: Pick<WeakMap<object, unknown>, 'get'> = binding.refs;
  const publishedFields = readFields(engine);
  const isDiagnostic = diagnostics.has(engine);
  return {
    instances,
    baselineFields: isDiagnostic
      ? checkpoints.get(engine) ?? new Map()
      : publishedFields,
    publishedFields,
    isDiagnostic,
    get memory(): ReadonlyMap<unknown, unknown> {
      throw new Error('Settlement observation unavailable: committed field memory');
    },
  };
}

/** Index published reads by native lifetime. */
function readFields(engine: Calculator): ReadonlyMap<unknown, unknown> {
  return new Map(listLiveReadings(engine).map(({ ref, path, reading }) => [
    ref,
    {
      output: reading.output,
      types: reading.kinds,
      context: { dataPath: path },
      injectDeclarations: reading.selections.flatMap(
        ({ injectTo }) => injectTo ? [injectTo.schemaPath] : [],
      ),
    },
  ]));
}
