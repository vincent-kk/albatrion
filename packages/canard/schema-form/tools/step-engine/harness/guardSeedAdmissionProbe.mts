import { packageRoot } from '../paths.mjs';
import { workload } from '../core-m1/p5/trace-gate-workload.mts';
import { describeBlueprint } from '../../../src/core/engine/processes/calculate/processes/blueprintInput/index.ts';
import { compileRoot } from '../../../src/core/engine/processes/calculate/processes/prepare/utils/compileFormInput/utils/compileRoot.ts';
const { blueprint } = await import(packageRoot + '/src/core/engine/processes/compile/index.ts');

for (const seed of [1, 2, 3, 5, 7]) {
  const { schema } = workload(seed);
  const input = describeBlueprint(blueprint(schema));
  const open = (edge) => {
    const bad = edge.contributions.flatMap((c) => c.gates.flatMap(({ schemaPath, condition }) =>
      'expression' in condition && !condition.expression.exhaustive ? [[schemaPath, condition.expression.reads]] : []));
    const { properties, prefix, items } = edge.layout();
    return [...bad, ...properties.concat(prefix.flat(), items ?? []).flatMap(open)];
  };
  console.log(JSON.stringify({ seed, gated: compileRoot(input, true), unproven: Object.fromEntries(open(input.root)) }));
}
