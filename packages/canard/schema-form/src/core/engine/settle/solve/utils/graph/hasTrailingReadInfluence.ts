import { isCanonicalArrayIndex } from '../../../../utils/paths/isCanonicalArrayIndex';

/**
 * Decide whether a later array slot can make an earlier published read present.
 * @param reader - Published read pointer, possibly beneath a position
 * @param writer - Field whose output an equation changes
 * @param trimmed - Host pointers with a possible trailing-empty mask
 * @returns Whether the writer shares a trimmed suffix containing the read
 */
export const hasTrailingReadInfluence = (
  reader: string,
  writer: string,
  trimmed: readonly string[],
): boolean =>
  trimmed.some((array) => {
    const prefix = array + '/';
    if (!reader.startsWith(prefix) || !writer.startsWith(prefix)) return false;
    const readIndex = reader.slice(prefix.length).split('/', 1)[0];
    const writeIndex = writer.slice(prefix.length).split('/', 1)[0];
    return (
      isCanonicalArrayIndex(readIndex) &&
      isCanonicalArrayIndex(writeIndex) &&
      Number(writeIndex) >= Number(readIndex)
    );
  });
