import type {
  Blueprint,
  SchemaFragment,
} from '../../../../../structures/blueprint';
import { isNullOnlyType } from '../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';

/**
 * List the union branches whose `type` takes null alone, with their references and pieces, which describe the same field. A
 * definition that also stands outside such a branch makes its fields there, so it is left out.
 * @param blueprint - The graph of the form.
 * @param union - The union branches with the definitions they refer to.
 * @returns The fragments whose `properties` make no field.
 */
export function collectNullOnly(
  { fragments }: Blueprint,
  union: ReadonlySet<number>,
): ReadonlySet<number> {
  const branches = new Set<number>();
  for (const id of union)
    if (isNullOnlyType(readSchemaObject(fragments[id].schema).type))
      branches.add(id);
  const nullOnly = new Set(branches);
  if (!nullOnly.size) return nullOnly;
  for (const id of nullOnly)
    for (const child of fragments[id].children)
      if (fragments[child].hostPath === fragments[id].hostPath)
        nullOnly.add(child);
  // The type of a branch can stand in the definition it refers to, so the branch itself is none of them then.
  const isOutside = ({ id, ways }: SchemaFragment): boolean =>
    ways.some(
      ({ holderId, isTarget }) =>
        !nullOnly.has(holderId) &&
        !(branches.has(id) && (!isTarget || union.has(holderId))),
    );
  const pending = [...nullOnly];
  for (const id of pending) {
    if (!nullOnly.has(id) || !isOutside(fragments[id])) continue;
    nullOnly.delete(id);
    pending.push(...fragments[id].children);
  }
  const elsewhere = new Set<string>();
  for (const { id, schemaPath } of fragments)
    if (!nullOnly.has(id)) elsewhere.add(schemaPath);
  for (const id of nullOnly)
    if (elsewhere.has(fragments[id].schemaPath)) nullOnly.delete(id);
  return nullOnly;
}
