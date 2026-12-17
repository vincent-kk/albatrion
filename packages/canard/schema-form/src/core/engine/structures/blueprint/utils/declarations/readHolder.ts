import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { TILDE_ESCAPE_PREFIX } from '@/schema-form/constants/pointerEscape';
import {
  SCHEMA_KEYWORD_REFERENCE,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { PropertyDeclaration } from '../../types/node';
import type { BlueprintSchema } from '../../types/schema';

/**
 * Find the authored address of the `$ref` an edge enters through: the first own declaration whose schema holds a
 * `$ref`, or, when the edge rebinds a template authored elsewhere, its first declaration's address when the
 * authored root holds a `$ref` there.
 * @param root - The authored root schema
 * @param own - The edge's own declarations
 * @param templatePath - Authored address of the edge's template
 * @param isRebound - Whether the edge is a referring entry (not the root or an array position)
 * @returns The holder's authored address, or undefined when the edge enters through no `$ref`
 */
export function readHolder(
  root: BlueprintSchema,
  own: readonly PropertyDeclaration[],
  templatePath: string,
  isRebound: boolean,
): string | undefined {
  const holder = own.find(
    ({ schema }) =>
      typeof schema === 'object' && typeof schema.$ref === 'string',
  );
  if (holder) return holder.schemaPath;
  const first = own[0];
  if (!isRebound || !first || first.schemaPath === templatePath)
    return undefined;
  let authored: unknown = root;
  for (const name of first.schemaPath
    .replace(/^#/, $.Root)
    .split($.Separator)
    .slice(1)) {
    const segment = name.replace(/~1/g, $.Separator).replace(/~0/g, TILDE_ESCAPE_PREFIX);
    if (
      typeof authored !== 'object' ||
      authored === null ||
      !Object.prototype.hasOwnProperty.call(authored, segment)
    )
      return undefined;
    authored = Reflect.get(authored, segment);
  }
  return typeof authored === 'object' &&
    authored !== null &&
    typeof Reflect.get(authored, SCHEMA_KEYWORD_REFERENCE) === 'string'
    ? first.schemaPath
    : undefined;
}
