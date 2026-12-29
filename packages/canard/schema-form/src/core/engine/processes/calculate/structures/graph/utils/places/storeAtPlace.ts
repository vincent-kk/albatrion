/**
 * Keep something for one place that uses a template, such as an answer (`GraphAdmission.answersAt`).
 * @param table - A table of the graph that holds the place; gains the value.
 * @param local - The coordinate of the list, or of the property that opens a region.
 * @param position - The tuple position, or the number of tuple positions for the repeated item; undefined for a region.
 * @param value - What to keep.
 */
export function storeAtPlace<Value>(
  table: Map<number, Value[]>,
  local: number,
  position = 0,
  value: Value,
): void {
  const byPosition = table.get(local) ?? [];
  table.set(local, byPosition);
  byPosition[position] = value;
}
