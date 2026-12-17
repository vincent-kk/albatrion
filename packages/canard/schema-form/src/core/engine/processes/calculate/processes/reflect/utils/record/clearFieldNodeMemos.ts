import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Clear the validation declaration key when a record is rebound, reset or disposed.
 * @param node - Occurrence reached by that boundary's walk; a departed reference keeps these fields, but every memo read revalidates its inputs
 * @returns Nothing; the next validation read recomputes the key
 */
export const clearFieldNodeMemos = (
  node: Pick<FieldNodeRecord<unknown>, '__declarationKey__'>,
): void => {
  node.__declarationKey__ = undefined;
};
