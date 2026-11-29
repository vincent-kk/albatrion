import type { initialSources } from '../../../../__tests__/step-reference/initialSources';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { LoadProtection } from '../../../types/sourceState';
import { readFieldPath } from './readFieldPath';

/**
 * Recover the minimal protected scope roots from reference coverage.
 * @param fields - Complete layout, including latent field addresses.
 * @param load - Protected default policy for the current operation.
 * @returns Covered scopes, with fill comparison already supplied in the view.
 */
export function readLoadScope(
  fields: readonly Field[],
  load?: ReturnType<typeof initialSources>,
): LoadProtection | undefined {
  if (!load) return undefined;
  return {
    scopes: fields
      .filter(
        ({ path, parent }) =>
          load.covers(path) && (!parent || !load.covers(parent.path)),
      )
      .map(readFieldPath),
    anchors: [],
  };
}
