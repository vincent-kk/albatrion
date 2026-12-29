import { holdsEnough } from '../../../../../../../structures/state/utils/selections/holdsEnough';
import type { PlaceQuestion } from '../../../../../types/templatePlace';

/**
 * Tell whether the `active`s of fields alone can give a yes. The first reading of loaded data looks past those, and never
 * past the condition of a fragment.
 */
export const isDecidedByFields = (question: PlaceQuestion): boolean =>
  holdsEnough(question, ({ isOfField }) => isOfField === true);
