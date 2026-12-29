import { sameList } from '../../../../../../../../foundations/utils/compute/sameList';
import type {
  AbsentFields,
  AbsentSite,
} from '../../../../../../structures/contract/types/calculator';
import { VIRTUAL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { createPresenceReader } from './createPresenceReader';
import type { AbsentRowReader } from './createRowReader';
import { createSiteSelector } from './createSiteSelector';
import type { AbsentScope } from './types/absentScope';

/**
 * Create what tells the fields of an object in a row that is not there: those that every such row has.
 * @param unit - The unit of the object.
 * @param object - The object.
 * @param reader - Reads in the row.
 * @param scope - What the lists of the form share.
 * @returns A function from what the reader reads to the facts, where equal facts are one object. Undefined for a property that
 *   recurs: its fields have no end, so it shows them as they are written.
 */
export function createFieldsSelector(
  unit: CompileUnit,
  object: number,
  reader: AbsentRowReader,
  scope: AbsentScope,
): ((facts: readonly unknown[]) => AbsentFields) | undefined {
  const { graph } = unit;
  if (graph.propertyRegions?.has(object)) return undefined;
  const fields = [...(graph.childByKey[object] ?? [])]
    .filter(([, [id]]) => graph.kind[id] !== VIRTUAL)
    .map(([name, [id]]) => ({
      name,
      isPresent: createPresenceReader(unit, id, reader),
      select: createSiteSelector(unit, id, reader, scope),
    }));
  const known: AbsentFields[] = [];
  return (facts) => {
    const names: string[] = [];
    const sites: AbsentSite[] = [];
    for (const { name, isPresent, select } of fields) {
      const site = select(facts);
      if (!site.selections.length || !isPresent(facts, site)) continue;
      names.push(name);
      sites.push(site);
    }
    const held = known.find(
      (each) => sameList(each.sites, sites) && sameList(each.names, names),
    );
    if (held) return held;
    const shown = Object.freeze({ names, sites });
    known.push(shown);
    return shown;
  };
}
