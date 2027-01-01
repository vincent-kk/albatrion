/** Internal datum of a place that binds a shared template; JSON serialization omits it. */
export const BOUND_RANKS = Symbol.for('@canard/schema-form.boundRanks');

/**
 * Where a template stands. Its declarations carry the ranks of the place it was built at, so a place that shares it says what
 * those become there. Entries at one index belong together.
 */
export interface BoundRanks {
  /** The rank of each input the template was built from. */
  readonly template: readonly (readonly number[])[];
  /** The rank of each input at the place that binds it. */
  readonly place: readonly (readonly number[])[];
  /**
   * The references followed to each input at both (`Standing.depths`). Present where one comes by a reference with a setting
   * beside it, because only there can two inputs have one rank.
   */
  readonly depths?: Pick<BoundRanks, 'template' | 'place'>;
}
