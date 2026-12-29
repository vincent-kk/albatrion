import type { PropertyDeclaration } from '../../types/node';

/** Tell whether a declaration gives its field a kind. The type of a piece inside an open alternative narrows only that one. */
export const decidesKind = ({ ownTypes, within }: PropertyDeclaration): boolean =>
  ownTypes !== undefined && within === undefined;
