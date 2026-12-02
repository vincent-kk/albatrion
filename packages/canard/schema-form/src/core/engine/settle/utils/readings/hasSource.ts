import type { ModelValue } from '../../types/modelData';
import type { FieldSource } from '../../types/sourceState';

/**
 * Judge whether the current reading can attribute a source to the field.
 * @param raw - Source delivered to the current reading before acceptance
 * @param rawContainer - Container kind last installed at the working slot
 * @param virtual - Projection of a virtual group with no source of its own
 * @param isSuppliedByFormula - Projection receiving its source from a formula
 * @returns Whether the reading has a direct source or a visible stored container
 *
 * Projection ignores the stored container for virtual groups and formula
 * readings. Write comparison passes the installed source, including its
 * container tag, because it judges the working slot after earlier writes.
 */
export function hasSource(
  raw: ModelValue,
  rawContainer: FieldSource['rawContainer'],
  virtual = false,
  isSuppliedByFormula = false,
): boolean {
  return (
    raw !== undefined ||
    (!virtual && !isSuppliedByFormula && rawContainer !== undefined)
  );
}
