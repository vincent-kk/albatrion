import type { Blueprint } from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';
import type { InputSourceBinding } from '../../types/inputScreen';

/**
 * Read one field's raw source at a completed member, including a virtual tuple.
 * @param blueprint - Analysis providing stored layouts and virtual membership.
 * @param sources - Installed slot bindings at this member endpoint.
 * @param fields - Live field bindings at the same endpoint.
 * @param field - Reading of the field at that endpoint.
 * @param readLeaf - Optional delivery reading of a scalar source.
 * @returns Source before interpretation, with split layouts assembled.
 */
export function readStoredSource(
  blueprint: Blueprint,
  sources: ReadonlyMap<string, FieldSource>,
  fields: ReadonlyMap<InstanceId, InputSourceBinding>,
  field: InputSourceBinding,
  readLeaf?: (source: FieldSource) => ModelValue,
): ModelValue {
  const template = blueprint.nodes[field.template];
  if (template.kind === 'virtual') {
    const members = new Map<string | number | undefined, InputSourceBinding>();
    for (const candidate of fields.values())
      if (candidate.parent === field.parent)
        members.set(candidate.path.at(-1), candidate);
    return (template.fields ?? []).map((name) => {
      const member = members.get(name);
      return (
        member && readStoredSource(blueprint, sources, fields, member, readLeaf)
      );
    });
  }
  const source = field.slot === undefined ? undefined : sources.get(field.slot);
  const owner = source && blueprint.nodes[source.template];
  return source && owner
    ? readInstalledSource(
        sources,
        owner,
        source,
        readStorageTemplates(blueprint.root, source.path),
        readLeaf,
      )
    : undefined;
}
