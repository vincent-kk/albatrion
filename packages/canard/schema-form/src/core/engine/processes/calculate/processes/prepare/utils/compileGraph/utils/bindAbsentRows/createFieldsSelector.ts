import type {
  AbsentFields,
  AbsentSite,
} from '../../../../../../structures/contract/types/calculator';
import { VIRTUAL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { createPresenceReader } from './createPresenceReader';
import { createKeptAnswers } from './createKeptAnswers';
import { type AbsentRowReader, createRowReader } from './createRowReader';
import { createSiteSelector } from './createSiteSelector';
import { selectOnce } from './selectOnce';
import type { AbsentScope, Select } from './types/absentScope';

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
    const { template } = region;
    if (unit.isPropertyRegion) {
      const written = scope.written.get(template) ?? listWritten(template);
      scope.written.set(template, written);
      return () => written;
    }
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
  const findKept = createKeptAnswers<AbsentFields>(unit.compilation.inputs);
  return (facts) => {
    const present = fields.map(({ isPresent, select }) => {
      const site = select(facts);
      return site.selections.length && isPresent(facts, site)
        ? site
        : undefined;
    });
    return findKept(present, () => {
      const names: string[] = [];
      const sites: AbsentSite[] = [];
      present.forEach((site, at) => {
        if (!site) return;
        names.push(fields[at].name);
        sites.push(site);
      });
      return Object.freeze({ names, sites });
    });
  };
}

/** Tell the fields where a definition came back to itself: their names in the order in which the object lays them out. */
const listWritten = ({ graph }: CompileUnit): AbsentFields => {
  const names = [...(graph.childByKey[0] ?? [])].flatMap(([name, [id]]) =>
    graph.kind[id] === VIRTUAL ? [] : name,
  );
  return Object.freeze({ names, sites: [], isWritten: true });
};
