import type { ModelValue } from '../../../../../../types/modelData';
import type { SolveInput } from '../../../../../../types/solve';
import type { FieldSource } from '../../../../../../types/sourceState';
import type { ProjectedField } from '../../../../../types/projectedField';
import { filterAuthoredStoredView } from './filterAuthoredStoredView';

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
  return filterAuthoredStoredView(
    input.blueprint.schema,
    host.source.path,
    assemble(host.source, host, input.sources),
  );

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

