import type { SharedCondition } from '../../../../../types/templatePlace';

/**
 * Tell whether the `active`s of fields alone can give a yes. The first reading of loaded data looks past those, and never
 * past the condition of a fragment.
 */
export const isDecidedByFields = ({ conditionLists }: Pick<SharedCondition, 'conditionLists'>): boolean =>
  conditionLists.some((list) =>
    list.every(({ isOfField }) => isOfField === true),
  );
