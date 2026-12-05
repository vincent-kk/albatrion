import type { Kind } from '../types';

/**
 * Read structural kinds independently of integer and nullable restrictions.
 * @param kinds - Accepted kinds at one authored declaration.
 * @returns Kinds describing the shape shared by compatible declarations.
 */
export function readShapeKinds(kinds: readonly Kind[]): Kind[] {
  const shape = kinds
    .filter((kind) => kind !== 'null')
    .map((kind) => (kind === 'integer' ? 'number' : kind));
  return shape.length ? shape : ['null'];
}
