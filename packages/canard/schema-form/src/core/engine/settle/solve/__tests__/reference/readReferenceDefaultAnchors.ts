import { acceptsSource } from '../../../../__tests__/step-reference/acceptsSource';
import { fillMissing } from '../../../../__tests__/step-reference/fillMissing';
import { templateAtPath } from '../../../../__tests__/step-reference/templateAtPath';
import { workingOutput } from '../../../../__tests__/step-reference/workingOutput';
import type { FieldPath } from '../../../types/address';
import type { LoadProtection } from '../../../types/sourceState';
import {
  CYCLIC_INPUT,
  copyCallerInput,
} from '../../../utils/writes/copyCallerInput';
import type { FirstSolveFacts } from './firstSolveFacts';

/**
 * Restore the reference's initial defaults at a captured Solve checkpoint.
 * @param facts - Initial contributions recorded before this Solve
 * @param scopes - Scope pointers, in the same order as the engine's scopes
 * @param path - Decode each pointer according to the installed source bindings
 * @returns Raw default source channel and authored ownership for Solve
 */
export const readReferenceDefaultAnchors = (
  facts: FirstSolveFacts,
  scopes: readonly string[],
  path: (pointer: string) => FieldPath,
): Pick<LoadProtection, 'defaults' | 'anchors'> => {
  const tree = workingOutput(facts.template, undefined);
  const anchors: LoadProtection['anchors'][number][] = [];
  for (const { path: target, value, readings } of facts.initialDefaults ?? []) {
    tree.write(
      target,
      fillMissing(
        tree.read(target),
        value,
        {
          acceptsHeld: (address, raw) =>
            acceptsSource(raw, readings.get(address)?.types),
          isTerminal: (address) =>
            templateAtPath(facts.template, address)?.isTerminal === true,
        },
        target,
      ),
    );
    const copied = copyCallerInput(value);
    if (copied !== CYCLIC_INPUT)
      anchors.push({
        source: { slot: '', path: path(target), template: 0, value: copied },
        origin: { kind: 'default', declaration: target },
      });
  }
  return {
    anchors,
    defaults: scopes.map((scope) => {
      const value = copyCallerInput(tree.read(scope));
      return value === CYCLIC_INPUT ? undefined : value;
    }),
  };
};
