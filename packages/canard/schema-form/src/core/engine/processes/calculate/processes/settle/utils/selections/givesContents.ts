import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../../structures/graph/types/selection';

/**
 * Tell whether a declaration that applies gives a container its rows or names, whatever type it states. What the container holds belongs
 * to these fields then, also while the node of the address is of another kind.
 * @param facts - The selection at the address; none where the address has one kind.
 * @param kind - The container, `OBJECT` or `ARRAY`.
 */
export const givesContents = (
  facts: SelectedFacts | undefined,
  kind: number,
): boolean =>
  facts?.selections.some(({ children }) =>
    kind === OBJECT ? children?.hasNames : children?.hasRows,
  ) === true;
