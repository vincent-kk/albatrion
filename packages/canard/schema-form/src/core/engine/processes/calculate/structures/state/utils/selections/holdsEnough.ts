/** Lists of conditions behind a question about the place of a template. */
interface ConditionLists<Gate> {
  readonly conditionLists: readonly (readonly Gate[])[];
  /** Present where two of the lists have to hold, not one. */
  readonly needsTwo?: true;
}

/**
 * Tell whether as many lists of conditions hold as a question needs for a yes.
 * @param question - The lists. A list holds while every condition in it does.
 * @param holds - Tells whether a condition holds.
 */
export function holdsEnough<Gate>(
  { conditionLists, needsTwo }: ConditionLists<Gate>,
  holds: (gate: Gate) => boolean,
): boolean {
  const isOpen = (list: readonly Gate[]) => list.every(holds);
  const first = conditionLists.findIndex(isOpen);
  if (first < 0 || !needsTwo) return first >= 0;
  return conditionLists.slice(first + 1).some(isOpen);
}
