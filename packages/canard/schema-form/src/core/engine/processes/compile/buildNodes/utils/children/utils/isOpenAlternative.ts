import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/**
 * Tell whether a declaration is an open alternative that can leave a type out. Every way to it makes it one, because its place is
 * that in the keyword which holds it.
 * @param declaration - The declaration, after what it opens is recorded (`PropertyDeclaration.branch`).
 */
export const isOpenAlternative = ({
  branch,
}: Pick<PropertyDeclaration, 'branch'>): boolean =>
  branch?.some(({ opens }) => opens) === true;
