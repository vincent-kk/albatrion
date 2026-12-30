import type { SchemaInput } from '../../../../types/analysis';

/**
 * Name what tells a declaration of an address from the others: its authored address and everything that the way to it decides
 * beside its conditions and its rank. Each of these facts has a few values, so one definition has a few declarations at most.
 * @param input - The declaration, with the context its own conditions give it.
 */
export const nameEntry = ({
  schemaPath,
  role,
  context,
  isFragment,
  isShapePart,
  isDeclaredInFragment,
  isAdmissionOnly,
  isUnstatedTag,
}: SchemaInput): string =>
  JSON.stringify([
    schemaPath,
    role,
    context,
    isFragment === true,
    isShapePart === true,
    isDeclaredInFragment === true,
    isAdmissionOnly === true,
    isUnstatedTag === true,
  ]);
