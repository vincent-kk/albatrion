import type { CompileUnit } from '../../../../types/compileUnit';
import type { AbsentRowReader } from './createRowReader';
import type { AbsentContents, Select } from './types/absentScope';

/**
 * Give what tells the facts of a template, created once for all places that give it the same.
 * @param template - The template of a row, or of the fields of a property that recurs.
 * @param reader - Reads in the template at this place.
 * @param contents - Keeps what the templates of its sort show.
 * @param create - Creates it with the reader.
 */
export function selectOnce<Facts>(
  template: CompileUnit,
  reader: AbsentRowReader,
  { known, constants }: AbsentContents<Facts>,
  create: () => Select<Facts>,
): Select<Facts> {
  const constant = constants.get(template);
  if (constant) return constant;
  const places = known.get(template) ?? [];
  known.set(template, places);
  const held = places.find(({ needs }) =>
    needs.every(({ need, given }) => reader.meet(need) === given),
  );
  if (held) return held.select;
  const select = create();
  const needs = [...reader.needs.values()];
  if (needs.length) {
    const once = keepLast(select);
    places.push({ needs, select: once });
    return once;
  }
  const shown = select([]);
  const selectConstant = () => shown;
  constants.set(template, selectConstant);
  return selectConstant;
}

/** Many ways lead to one template, and each asks for the same facts. */
function keepLast<Facts>(select: Select<Facts>): Select<Facts> {
  let last: { facts: unknown; shown: Facts } | undefined;
  return (facts) => {
    if (last?.facts !== facts) last = { facts, shown: select(facts) };
    return last.shown;
  };
}
