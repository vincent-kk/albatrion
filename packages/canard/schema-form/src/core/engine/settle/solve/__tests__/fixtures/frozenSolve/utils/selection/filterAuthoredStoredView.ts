import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { localReferences } from '../../../../../../../__tests__/step-reference/compileSchema/localReferences';
import type { ModelValue } from '../../../../../../types/modelData';
import type { AuthoredStoredDeclaration } from './authoredStoredDeclaration';
import { expandAuthoredStoredDeclarations } from './expandAuthoredStoredDeclarations';
import { hasAuthoredStoredDerivation } from './hasAuthoredStoredDerivation';
import { readAuthoredStoredChild } from './readAuthoredStoredChild';

/**
 * Filter reconstructed candidate data against the authored document.
 * @param schema - Complete original schema, including definitions.
 * @param path - Host's typed path from the form root.
 * @param value - Reconstructed candidate data at the host.
 * @returns Raw host data with all authored derived destinations removed.
 */
export function filterAuthoredStoredView(
  schema: unknown,
  path: readonly (string | number)[],
  value: ModelValue,
): ModelValue {
  if (!isPlainObject(schema)) return value;
  let resolver: ReturnType<typeof localReferences> | undefined;
  const resolve: ReturnType<typeof localReferences> = (reference, holder) =>
    (resolver ??= localReferences(schema))(reference, holder);
  const expand = (parts: readonly AuthoredStoredDeclaration[]) =>
    expandAuthoredStoredDeclarations(parts, resolve);
  let declarations = expand([{ schema, path: '#', isFragment: false }]);
  if (isDerived(declarations)) return undefined;
  for (const token of path) {
    const edge = readEdge(declarations, token);
    if (edge.excluded) return undefined;
    declarations = edge.declarations;
  }
  return filter(value, declarations);

  /**
   * Check ownership of one child and gather all schemas applicable there.
   * @param owners - Authored schemas contributing at the parent.
   * @param token - A literal key or a numeric array index.
   * @returns Child declarations and their static exclusion decision.
   */
  function readEdge(
    owners: readonly AuthoredStoredDeclaration[],
    token: string | number,
  ) {
    const parts = owners.map((owner) => readAuthoredStoredChild(owner, token));
    const declarations = expand(parts.filter((part) => part !== undefined));
    const excluded =
      declarations.length > 0 &&
      (isDerived(declarations) ||
        owners.some((owner, index) =>
          hasAuthoredStoredDerivation(owner, token, parts[index] !== undefined),
        ));
    return { declarations, excluded };
  }

  /**
   * Reconstruct the filtered JSON value using separate key and index traversal.
   * @param data - Stored payload before projection or masking.
   * @param owners - Authored declarations applicable to this occurrence.
   * @returns Stored reading with omitted keys and preserved positional extent.
   */
  function filter(
    data: ModelValue,
    owners: readonly AuthoredStoredDeclaration[],
  ): ModelValue {
    if (!owners.length) return data;
    const read = (token: string | number, portion: ModelValue) => {
      const edge = readEdge(owners, token);
      return edge.excluded ? undefined : filter(portion, edge.declarations);
    };
    if (isArray(data))
      return Array.from(data, (portion, position) => read(position, portion));
    if (!isPlainObject<Readonly<Record<string, ModelValue>>>(data)) return data;
    return Object.fromEntries(
      Object.entries(data).flatMap(([name, portion]) => {
        const value = read(name, portion);
        return value === undefined ? [] : [[name, value]];
      }),
    );
  }
}

/**
 * Check the rules authored directly at the field.
 * @param declarations - Same-address declarations in their authored roles.
 * @returns Whether a field-level derived rule occurs in any of them.
 */
function isDerived(
  declarations: readonly AuthoredStoredDeclaration[],
): boolean {
  return declarations.some(
    ({ schema, isFragment }) =>
      !isFragment &&
      isPlainObject(schema.controls) &&
      schema.controls.derived !== undefined,
  );
}
