import type { MaterializationRequest } from '../../solveLayout/chargeMaterialization';
import type { ArrayExpansion } from '../../solveLayout/readArrayExpansions';
import type { Field } from '../../types';

/** A slot that can be admitted in the current recursive discovery layer. */
export type FrontierPlace =
  | {
      /** Deferred children of a recursive property with a reserved slot. */
      kind: 'property';
      /** Field that owns the reserved slot. */
      field: Field;
      /** A supplied property has no charge. */
      request?: MaterializationRequest;
    }
  | {
      /** Additional capacity representing a declaration-demanded recursive item. */
      kind: 'item';
      /** Parent array and item template. */
      expansion: ArrayExpansion;
      /** Numeric position at which to install the item. */
      index: number;
      /** Proposed charge for this position. */
      request: MaterializationRequest;
    };
