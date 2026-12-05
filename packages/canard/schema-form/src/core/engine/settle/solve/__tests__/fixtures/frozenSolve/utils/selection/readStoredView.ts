import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { getItemEntries } from '../../../../../../../blueprint';
import type {
  BlueprintNode,
  PropertyDeclaration,
  StoredSourceAddress,
} from '../../../../../../../blueprint';
import type { ModelValue } from '../../../../../../types/modelData';
import type { SolveInput } from '../../../../../../types/solve';
import type { FieldSource } from '../../../../../../types/sourceState';
import type { ProjectedField } from '../../../../../types/projectedField';

/**
 * Independently reconstruct the stored view using all owned source rows.
 * @param input - Installed working rows and authored schema graph.
 * @param host - Candidate selected as this predicate's live host.
 * @returns Candidate data with the model's derived addresses removed.
 */
export function readStoredView(
  input: SolveInput,
  host: ProjectedField,
): ModelValue {
  let templates = [input.blueprint.root];
  if (templates.some((node) => ownDerived(node.declarations))) return undefined;
  for (const segment of host.source.path) {
    const next = readEdge(templates, segment);
    if (next.excluded) return undefined;
    templates = next.templates;
  }

  return filter(assemble(host.source, host, input.sources), templates);

  /**
   * Collect the complete stored payload independently of how it is projected.
   * @param source - Candidate's own raw portion.
   * @param projected - Chosen subtree, when the layout projects it.
   * @param store - Rows owned by the enclosing candidate.
   * @returns Complete raw data with retained child slots.
   */
  function assemble(
    source: FieldSource,
    projected: ProjectedField | undefined,
    store: SolveInput['sources'],
  ): ModelValue {
    if (!source.rawContainer) return source.value;
    const owned = projected?.candidateSources ?? store;
    const parts = new Map<string | number, [FieldSource, ProjectedField?]>();
    for (const child of owned.values()) {
      const segment = child.path.at(-1);
      if (child.parentSlot === source.slot && segment !== undefined)
        parts.set(segment, [child]);
    }
    for (const field of projected?.equationChildren ??
      projected?.children ??
      []) {
      const child = field.source;
      const segment = child.path.at(-1);
      if (
        segment !== undefined &&
        child.parentSlot === source.slot &&
        field.template.kind !== 'virtual' &&
        (field.isLive || !parts.get(segment)?.[1]?.isLive)
      )
        parts.set(segment, [child, field]);
    }
    if (source.rawContainer === 'array') {
      const raw = new Map(
        source.array.rawExtras.map(({ index, value }) => [index, value]),
      );
      return Array.from({ length: source.array.length }, (_, position) => {
        const part = parts.get(position);
        return part ? assemble(part[0], part[1], owned) : raw.get(position);
      });
    }
    const raw = new Map(Object.entries(source.object));
    for (const [name, [child, reading]] of parts) {
      if (typeof name !== 'string') continue;
      const value = assemble(child, reading, owned);
      if (value !== undefined) raw.set(name, value);
    }
    return Object.fromEntries(raw);
  }
}

/** Read all authored candidates at one typed address and check their parent controls. */
function readEdge(owners: readonly BlueprintNode[], part: string | number) {
  let excluded = false;
  const templates: BlueprintNode[] = [];
  for (const owner of owners) {
    owner.materializeChildren?.();
    const entries =
      typeof part === 'number'
        ? getItemEntries(owner, part)
        : owner.childEntries.filter(({ name }) => name === part);
    for (const { node, declarations } of entries) {
      if (node.kind === 'virtual') continue;
      templates.push(node);
      excluded ||= ownDerived(declarations);
    }
    const virtual =
      typeof part === 'string'
        ? owner.childEntries.filter(
            ({ node }) =>
              node.kind === 'virtual' && node.fields?.includes(part),
          )
        : [];
    excluded ||= virtual.some(({ declarations }) => ownDerived(declarations));
    for (const { scope, schema, isValidationOnly } of owner.declarations) {
      if (
        isValidationOnly ||
        !isPlainObject(schema) ||
        !isPlainObject(schema.controls)
      )
        continue;
      if (scope === 'fragment' && schema.controls.derived !== undefined) {
        if (typeof part === 'string')
          excluded ||=
            isPlainObject(schema.properties) &&
            hasOwnProperty(schema.properties, part);
        else {
          const tuple =
            schema.prefixItems ?? (isArray(schema.items) ? schema.items : []);
          const tail =
            schema.prefixItems === undefined && isArray(schema.items)
              ? schema.additionalItems
              : schema.items;
          excluded ||= (isArray(tuple) && part in tuple) || isPlainObject(tail);
        }
      }
      if (typeof part === 'string' && isArray(schema.controls.fields))
        for (const group of schema.controls.fields) {
          if (
            !isPlainObject(group) ||
            !isPlainObject(group.controls) ||
            group.controls.derived === undefined ||
            !isArray(group.targets)
          )
            continue;
          excluded ||=
            group.targets.includes(part) ||
            virtual.some(({ name }) => group.targets.includes(name));
        }
    }
  }
  return { excluded, templates };
}

/** Determine whether the authored declarations derive their own value. */
function ownDerived(declarations: readonly PropertyDeclaration[]): boolean {
  return declarations.some(
    ({ scope, schema, isValidationOnly }) =>
      scope === 'node' &&
      !isValidationOnly &&
      isPlainObject(schema) &&
      isPlainObject(schema.controls) &&
      schema.controls.derived !== undefined,
  );
}

/** Remove the excluded portions of an already reconstructed payload. */
function filter(
  value: ModelValue,
  owners: readonly BlueprintNode[],
  embedded: readonly StoredSourceAddress[] = [],
): ModelValue {
  const shapes = embedded.concat(
    owners.flatMap((owner) =>
      owner.readOpaqueSourceLayout ? [owner.readOpaqueSourceLayout()] : [],
    ),
  );
  const part = (key: string | number, data: ModelValue) => {
    const edge = readEdge(owners, key);
    if (edge.excluded) return undefined;
    const children = shapes.flatMap((shape) => {
      const child = shape.child(key);
      return child ? [child] : [];
    });
    return children.some(({ isDerived }) => isDerived)
      ? undefined
      : filter(data, edge.templates, children);
  };
  if (!owners.length && !shapes.length) return value;
  if (isArray(value))
    return Array.from(value, (data, index) => part(index, data));
  if (!isPlainObject<Readonly<Record<string, ModelValue>>>(value)) return value;
  const entries = Object.entries(value).map(
    ([name, data]) => [name, part(name, data)] as const,
  );
  return Object.fromEntries(entries.filter(([, data]) => data !== undefined));
}
