import type { CompileUnit } from '../../../../types/compileUnit';
import type { AbsentRowReader } from './createRowReader';
import type { AbsentScope, SelectSite } from './types/absentScope';

/**
 * Give what tells the facts of a row, created once for all places that give its template the same.
 * @param template - The template of the row.
 * @param reader - Reads in the row at this place.
 * @param scope - Keeps the rows.
 * @param create - Creates it with the reader.
 */
export function selectOnce(
  template: CompileUnit,
  reader: AbsentRowReader,
  { rows, constants }: AbsentScope,
  create: () => SelectSite,
): SelectSite {
  const constant = constants.get(template);
  if (constant) return constant;
  const known = rows.get(template) ?? [];
  rows.set(template, known);
  const held = known.find(({ needs }) =>
    needs.every(({ need, given }) => reader.meet(need) === given),
  );
  if (held) return held.select;
  const select = create();
  const needs = [...reader.needs.values()];
  if (needs.length) {
    const once = keepLast(select);
    known.push({ needs, select: once });
    return once;
  }
  const site = select([]);
  const constantSite = () => site;
  constants.set(template, constantSite);
  return constantSite;
}

/** Many ways lead to one row, and each asks for the same facts. */
function keepLast(select: SelectSite): SelectSite {
  let last: { facts: unknown; site: ReturnType<SelectSite> } | undefined;
  return (facts) => {
    if (last?.facts !== facts) last = { facts, site: select(facts) };
    return last.site;
  };
}
