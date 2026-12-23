/**
 * What installed items do with their original data: `take` the portion that created them, as in a load; `drop` it, in an
 * item created without original; or `keep` what they have, when only the source is replaced.
 */
export type OriginalPolicy = 'take' | 'drop' | 'keep';
