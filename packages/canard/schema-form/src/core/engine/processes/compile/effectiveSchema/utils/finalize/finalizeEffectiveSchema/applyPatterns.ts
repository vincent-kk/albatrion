import { isArray } from '@winglet/common-utils/filter';

import { ownedSchemaValues } from '../../../../../../foundations/utils/cache/valueMemos';
import type { EffectiveSchemaState } from '../../../types/state';

/**
 * Write every contributed pattern into a schema: the first as `pattern`, the others as `allOf` clauses after its own.
 * @param schema - Accumulated schema to write into
 * @param patterns - Contributed patterns in authored order, at least one
 */
export const applyPatterns = (
  schema: EffectiveSchemaState['schema'],
  patterns: EffectiveSchemaState['patterns'],
): void => {
  schema.pattern = patterns[0];
  if (patterns.length > 1) {
    const clauses = [...(isArray(schema.allOf) ? schema.allOf : [])];
    for (let index = 1; index < patterns.length; index++) {
      const clause = { pattern: patterns[index] };
      ownedSchemaValues.add(clause);
      clauses.push(clause);
    }
    schema.allOf = clauses;
    ownedSchemaValues.add(clauses);
  }
};
