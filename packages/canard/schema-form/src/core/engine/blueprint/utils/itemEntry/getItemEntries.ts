import { getHostDerived } from '../../../utils/cache/derivedRecords';
import type { BlueprintChildEntry, BlueprintNode } from '../../types/node';
import { getItemSchemaPath } from './getItemSchemaPath';

/** Entries belong to immutable templates and are allocated only for requested slots. */

/**
 * Bind every authored fold candidate to an array slot without creating runtime nodes.
 * Bindings keep the template's own paths and gates; the edge's `templateGates`, built with the
 * template, carries those gates to this host.
 * @param template - Analyzed array template with prefix or common item blueprints
 * @param index - Nonnegative array position whose binding is requested
 * @returns Immutable bindings in authored candidate order, empty for undeclared slots; throws when
 *   a candidate has no gate correspondence, a broken construction invariant
 */
export const getItemEntries = (
  template: BlueprintNode,
  index: number,
): readonly BlueprintChildEntry[] => {
  let entries = getHostDerived<
    'itemEntries',
    (readonly BlueprintChildEntry[])[]
  >(template).itemEntries;
  if (!entries) {
    entries = [];
    getHostDerived<'itemEntries', (readonly BlueprintChildEntry[])[]>(
      template,
    ).itemEntries = entries;
  }
  if (index in entries) return entries[index];
  const first = template.prefixItems?.[index] ?? template.item;
  const isPrefix = template.prefixItems?.[index] !== undefined;
  const candidates = isPrefix
    ? (template.prefixItemCandidates?.[index] ?? [first])
    : (template.itemCandidates ?? (first ? [first] : []));
  const gates = isPrefix
    ? template.prefixItemGates?.[index]
    : template.itemGates;
  const result: BlueprintChildEntry[] = [];
  for (let candidate = 0; candidate < candidates.length; candidate++) {
    const node = candidates[candidate];
    const templateGates = gates?.[candidate];
    if (!node || !templateGates)
      throw new Error('An item candidate must have its edge gates');
    const name = '' + index;
    const schemaPath = getItemSchemaPath(template, index, node);
    const declarations = [];
    for (let position = 0; position < node.declarations.length; position++) {
      const declaration = node.declarations[position];
      const binding = {
        ...declaration,
        gates: [...declaration.gates],
        order: [...declaration.order],
        name,
        path: node.path,
        hostPath: template.path,
        schemaPath:
          declaration.schemaPath === node.schemaPath
            ? schemaPath
            : declaration.schemaPath,
      };
      if (process.env.NODE_ENV !== 'production') {
        Object.freeze(binding.order);
        Object.freeze(binding.gates);
        Object.freeze(binding);
      }
      declarations.push(binding);
    }
    const entry = {
      name,
      node,
      hostPath: template.path,
      declarations,
      templateGates,
      isTemplateBound: true as const,
    };
    if (process.env.NODE_ENV !== 'production') {
      Object.freeze(declarations);
      Object.freeze(entry);
    }
    result.push(entry);
  }
  if (process.env.NODE_ENV !== 'production') Object.freeze(result);
  entries[index] = result;
  return result;
};
