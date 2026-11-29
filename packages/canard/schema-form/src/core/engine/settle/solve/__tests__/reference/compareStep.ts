import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import type { step } from '../../../../__tests__/step-reference/step';
import { comparisonSchema } from './comparisonSchema';
import { expectReferenceState } from './expectReferenceState';
import { recordFirstReferenceSolves } from './recordFirstReferenceSolves';

/**
 * Lift every raw state produced by an existing reference test into the engine comparison.
 * @param reference - Original reference step, without module mocks
 * @returns A reference step that also compares both Solve implementations
 */
export const compareStep =
  (reference: typeof step): typeof step =>
  (schema, before, operation, switches, seed, trace) => {
    const analyzed = comparisonSchema(schema);
    const provider = switches?.conditionProvider;
    const annotated =
      analyzed !== schema ? compileSchema(analyzed, provider) : undefined;
    const label = JSON.stringify(
      'kind' in operation ? operation.kind : operation.path,
    );
    return recordFirstReferenceSolves(
      () => reference(schema, before, operation, switches, seed, trace),
      (incoming, facts) =>
        expectReferenceState(
          analyzed,
          incoming,
          annotated ? { ...facts, template: annotated } : facts,
          'reference ' + label,
          provider,
        ),
    );
  };
