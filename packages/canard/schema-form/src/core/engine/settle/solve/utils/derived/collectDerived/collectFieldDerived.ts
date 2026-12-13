import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import {
  appendSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../../blueprint';
import type { BoundDerived } from '../../../types/boundDerived';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { readDeclarationBinding } from '../../selection/declarationBinding';
import { BoundFormula } from './BoundFormula';
import { readAuthoredWatches } from '../readAuthoredWatches';

/**
 * Locate the formula a field declaration authors, whether or not selection later lets it decide.
 * @param declaration - One bound declaration of the field; a fragment's own scope declares no formula of its own
 * @returns The `controls/derived` schema path when the declaration authors an expression string
 */
const readAuthoredFormula = ({
  schema,
  scope,
  schemaPath,
}: PropertyDeclaration): string | undefined =>
  scope === 'node' &&
  typeof schema === 'object' &&
  isPlainObject(schema.controls) &&
  typeof schema.controls.derived === 'string'
    ? appendSegment(appendSegment(schemaPath, 'controls'), 'derived')
    : undefined;

/**
 * Bind the possible formulas authored for one candidate occurrence.
 * @param state - Compiled expression index for the form
 * @param field - Concrete address and hosted declaration contributions
 * @param singleReads - Shared one-address argument or dependency vectors for this layout
 * @returns Deduplicated formula bindings in order of declaration
 */
export function collectFieldDerived(
  state: ProjectionState,
  field: ProjectedField,
  singleReads: Map<string, readonly string[]>,
): readonly BoundDerived[] {
  const { declarations, pointer, source, template } = field;
  if (template.kind === 'virtual') return EMPTY_ARRAY;
  const rules = new Map<string, BoundDerived>();
  const watches = readAuthoredWatches(declarations, pointer);
  for (const declaration of declarations) {
    const schemaPath = readAuthoredFormula(declaration);
    if (schemaPath === undefined) continue;
    const expression = state.expressions.get(schemaPath);
    if (!expression) continue;
    const key = JSON.stringify([source.slot, schemaPath]);
    if (rules.has(key)) continue;
    const host = declaration.controlHost ?? pointer;
    const args = shareReads(singleReads, expression.dependencies.map((read) =>
      resolvePointer(host, read),
    ));
    const reads = new Map(
      expression.dependencies.map((read, index) => [read, args[index]]),
    );
    for (const [text, path] of watches)
      if (!reads.has(text)) reads.set(text, path);
    const inputs = [...reads.values()];
    rules.set(key, new BoundFormula({
      source: { slot: source.slot, path: source.path },
      pointer,
      expression,
      arguments: args,
      reads: inputs.length === args.length && inputs.every((path, ordinal) => path === args[ordinal])
        ? args
        : shareReads(singleReads, inputs),
    }, readDeclarationBinding(declaration), template.kind, field.types.join(',')));
  }
  return rules.size ? [...rules.values()] : EMPTY_ARRAY;
}

/** Reuse immutable vectors for the same single resolved address. */
function shareReads(cache: Map<string, readonly string[]>, reads: readonly string[]): readonly string[] {
  if (reads.length === 0) return EMPTY_ARRAY;
  if (reads.length !== 1) return reads;
  const prior = cache.get(reads[0]);
  if (prior) return prior;
  cache.set(reads[0], reads);
  return reads;
}
