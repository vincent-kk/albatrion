/**
 * A rank in the whole form, told by what each template adds to the place where it is used. In a recursion ranks grow with every
 * level, and those of one wave have all but their ends in common.
 */
export interface RankPath {
  /** What it extends; absent where it begins at the form. */
  readonly around?: RankPath;
  /** The steps it adds. */
  readonly steps: readonly number[];
  /** How many paths it extends. */
  readonly depth: number;
}
