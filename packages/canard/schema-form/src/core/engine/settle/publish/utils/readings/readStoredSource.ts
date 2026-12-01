import type { Blueprint } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type {
  FieldReading,
  PublishedReadings,
} from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';

/**
 * Read one field's raw source at a completed member, including a virtual tuple.
 * @param blueprint - Analysis providing stored layouts and virtual membership.
 * @param sources - Installed slot bindings at this member endpoint.
 * @param published - Live fields at the same endpoint.
 * @param field - Reading of the field at that endpoint.
 * @returns Source before interpretation, with split layouts assembled.
 */
export function readStoredSource(
  blueprint: Blueprint,
  sources: ReadonlyMap<string, FieldSource>,
  published: PublishedReadings,
  field: FieldReading,
): ModelValue {
  const template = blueprint.nodes[field.template];
  if (template.kind === 'virtual') {
    const members = new Map<string | number | undefined, FieldReading>();
    for (const candidate of published.fields.values())
      if (candidate.parent === field.parent)
        members.set(candidate.path.at(-1), candidate);
    return (template.fields ?? []).map((name) => {
      const member = members.get(name);
      return member && readStoredSource(blueprint, sources, published, member);
    });
  }
  const source = field.slot === undefined ? undefined : sources.get(field.slot);
  const owner = source && blueprint.nodes[source.template];
  return source && owner
    ? readInstalledSource(sources, owner, source)
    : undefined;
}
