// Probe 5c R4: replaced copy of blueprint/buildNodes/utils/references/getTemplateKey.ts, loaded by p5/hook.mjs for the
// core arm (its imports resolve from the original module's location). Rule: the key and shape are JSON texts of the
// inputs' locations, contexts and gates; for one input with no gate, no `$ref`-only schema, not admission-only and not
// declared in a fragment, the same texts are assembled from JSON.stringify of the two strings (JSON.stringify of a
// two-string array is "[" + each string's JSON text joined by "," + "]"), without the arrays, Set and sort. Every
// other input list takes the original computation below unchanged. When globalThis.__p5verifyKey is set (check A),
// the original computation runs beside the fast one and mismatches are counted.
import type { AnalysisContext, SchemaInput } from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { describeGate } from '../gates/describeGate';
import { resolveReference } from './resolveReference';

export function getTemplateKey(
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
): { key: string; shape: string } {
  if (inputs.length === 1) {
    const input = inputs[0];
    const schema = readSchemaObject(input.schema);
    if (!input.gates.length && !input.isAdmissionOnly && !input.isDeclaredInFragment && typeof schema.$ref !== 'string') {
      const pair = '[' + JSON.stringify(input.schemaPath) + ',' + JSON.stringify(input.context) + ']';
      const fast = { key: '[[' + pair + ',[]]]', shape: '[' + JSON.stringify(pair) + ']' };
      const verify = (globalThis as any).__p5verifyKey;
      if (verify) {
        verify.fast++;
        const full = fullTemplateKey(context, inputs);
        if (full.key !== fast.key || full.shape !== fast.shape) verify.mismatches++;
      }
      return fast;
    }
  }
  return fullTemplateKey(context, inputs);
}

/** The original computation (getTemplateKey.ts), unchanged. */
function fullTemplateKey(
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
): { key: string; shape: string } {
  const locations = inputs.map((input) => {
    const schema = readSchemaObject(input.schema);
    const location =
      typeof schema.$ref === 'string' && Object.keys(schema).length === 1
        ? resolveReference(context, schema.$ref, input.schemaPath).schemaPath
        : input.schemaPath;
    return input.isAdmissionOnly
      ? [location, input.context, true]
      : [location, input.context];
  });
  return {
    key: JSON.stringify(
      inputs.map(({ gates, isDeclaredInFragment }, index) => {
        const described = gates.map(describeGate);
        return isDeclaredInFragment
          ? [locations[index], described, true]
          : [locations[index], described];
      }),
    ),
    shape: JSON.stringify(
      [...new Set(locations.map((input) => JSON.stringify(input)))].sort(),
    ),
  };
}
