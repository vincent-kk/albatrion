/** A schema layout the ranker cannot compile. */
export class RankingRefusal extends Error {
  constructor(
    readonly refusal: 'position-feeds-items',
    message: string,
  ) {
    super(message);
  }
}
