import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { JSONSchemaError } from '@/schema-form/errors';

import { annotateGeneratedSchema } from '../../../../__tests__/step-reference/front-end-parity/annotateGeneratedSchema';
import type { Schema } from '../../../../__tests__/step-reference/types';
import { blueprint } from '../../../../blueprint';

/**
 * Compile the original fixture if possible or apply the existing parity annotation.
 * @param schema - Reference test form, with authored operations preserved
 * @returns Schema to pass to both sides of the pure Solve comparison
 */
export const comparisonSchema = (schema: Schema): Schema => {
  try {
    blueprint(schema, { deferRecursiveShape: true, bindUnionChildren: true });
    return schema;
  } catch (error) {
    if (!(error instanceof JSONSchemaError)) throw error;
    const fragments = [schema];
    let kind: 'object' | 'array' | undefined;
    for (const fragment of fragments) {
      if (fragment.properties !== undefined) kind ??= 'object';
      if (fragment.items !== undefined || fragment.prefixItems !== undefined)
        kind ??= 'array';
      for (const keyword of ['allOf', 'oneOf', 'anyOf']) {
        const branches = fragment[keyword];
        if (isArray(branches))
          fragments.push(
            ...branches.filter((value): value is Schema =>
              isPlainObject<Schema>(value),
            ),
          );
      }
      for (const keyword of ['then', 'else']) {
        const branch = fragment[keyword];
        if (isPlainObject<Schema>(branch)) fragments.push(branch);
      }
    }
    return annotateGeneratedSchema(
      schema.type === undefined && kind ? { ...schema, type: kind } : schema,
    );
  }
};
