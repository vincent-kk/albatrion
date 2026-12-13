import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type {
  BlueprintSchema,
  PropertyDeclaration,
} from '../../../../blueprint';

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
    .replace(/^#/, '')
    .split($.Separator)
    .slice(1)) {
    const segment = name.replace(/~1/g, $.Separator).replace(/~0/g, '~');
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
    typeof Reflect.get(authored, '$ref') === 'string'
    ? first.schemaPath
    : undefined;
}
