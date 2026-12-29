import { sameList } from '../../../../../../../../foundations/utils/compute/sameList';
import type {
  AbsentFields,
  AbsentSite,
} from '../../../../../../structures/contract/types/calculator';
import { VIRTUAL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { createPresenceReader } from './createPresenceReader';
import { type AbsentRowReader, createRowReader } from './createRowReader';
import { createSiteSelector } from './createSiteSelector';
import { selectOnce } from './selectOnce';
import type { AbsentScope, Select } from './types/absentScope';

/** The fields where a definition came back to itself. */
const WRITTEN: AbsentFields = Object.freeze({
  names: [],
  sites: [],
  isWritten: true,
});

/**
 * Create what tells the fields of an object in a row that is not there: those that every such row has.
 * @param unit - The unit of the object.
 * @param object - The object.
 * @param reader - Reads in the row.
 * @param scope - What the lists of the form share.
 * @returns A function from what the reader reads to the facts, where equal facts are one object. The fields of a property that
 *   recurs have no end: they are followed once, and shown as they are written where it recurs in them.
 */
export function createFieldsSelector(
  unit: CompileUnit,
  object: number,
  reader: AbsentRowReader,
  scope: AbsentScope,
): Select<AbsentFields> {
  const { graph } = unit;
  const region = unit.places?.find(
    ({ id, position }) => id === object && position === undefined,
  );
  if (region) {
    if (unit.isPropertyRegion) return () => WRITTEN;
    const { template } = region;
    const below = createRowReader(unit, region, reader);
    return selectOnce(template, below, scope.regions, () =>
      createFieldsSelector(template, 0, below, scope),
    );
  }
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
