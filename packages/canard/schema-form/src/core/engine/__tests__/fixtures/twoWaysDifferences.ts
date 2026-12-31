/** The places at which the forms of `two-ways` bring the shared definition. */
type Place = 'field' | 'row' | 'tuple' | 'below';
const PLACES: readonly Place[] = ['field', 'row', 'tuple', 'below'];
/** Where a piece of the root, or of the recursion, writes that address. */
const PIECES: Record<Place, readonly [holder: string, field: string]> = {
  field: ['#', 'p'],
  row: ['#', 'p/items'],
  tuple: ['#', 'p/prefixItems/0'],
  below: ['#/$defs/R', 'p'],
};

/** Name the first difference of forms that are alike at several places. */
const atPlaces = (
  forms: readonly string[],
  tell: (place: Place) => string,
  places: readonly Place[] = PLACES,
): Record<string, string> =>
  Object.fromEntries(
    places.flatMap((place) =>
      forms.map((form) => [
        `two-ways/${place}/${form}`,
        tell(place),
      ]),
    ),
  );

/** Tell the refusal of a branch for which the author has to state the type. */
const refuseBranch =
  (piece: number, keyword: 'oneOf' | 'anyOf') =>
  (place: Place): string => {
    const [holder, field] = PIECES[place];
    return `input 0 UNKNOWN_JSON_SCHEMA at ${holder}/allOf/${piece}/properties/${field}/${keyword}/0; Specify type explicitly for an unconstrained branch.`;
  };

/**
 * The forms of `two-ways` that differ from the model, by cause. None of them comes from the ways: a form with a definition of its own for
 * each way differs alike.
 */
export const TWO_WAYS_DIFFERENCES: Record<string, Readonly<Record<string, string>>> = {
  // A branch whose values are of several kinds, for which the engine asks the author to state the type.
  'unconstrained-branch': {
    ...atPlaces(
      [
        'enum/piece-open/outer/58',
        'enum/chosen-open/outer/178',
        'enum/tag-open/outer/418',
        'enum/if-open/outer/466',
        'enum/null-open/outer/730',
        'enum/conditional-open/outer/754',
        'enum/sibling-open/outer/874',
        'enum/chain-open/outer/946',
      ],
      refuseBranch(1, 'oneOf'),
    ),
    ...atPlaces(
      [
        'enum/plain-open/outer/10',
        'enum/plain-open-piece/outer/1018',
      ],
      refuseBranch(1, 'oneOf'),
      ['below'],
    ),
    ...atPlaces(
      [
        'enum/open-piece/outer/82',
        'enum/open-chosen/outer/154',
        'enum/open-tag/outer/442',
        'enum/open-else/outer/490',
        'enum/open-any/outer/562',
        'enum/open-host-open/outer/586',
        'enum/open-sibling/outer/898',
        'enum/open-chosen-piece/outer/1186',
      ],
      refuseBranch(0, 'oneOf'),
    ),
    ...atPlaces(
      [
        'enum/open-plain/outer/34',
        'enum/open-inner/outer/202',
        'enum/open-plain-any/outer/1210',
      ],
      refuseBranch(0, 'oneOf'),
      ['below'],
    ),
    ...atPlaces(
      [
        'enum/piece-any/outer/106',
        'enum/piece-any-piece/outer/1042',
      ],
      refuseBranch(1, 'anyOf'),
    ),
    ...atPlaces(
      [
        'enum/inner-any-sibling/outer/1138',
      ],
      refuseBranch(1, 'anyOf'),
      ['below'],
    ),
    ...atPlaces(
      [
        'enum/any-piece/outer/130',
        'enum/any-chain/outer/658',
      ],
      refuseBranch(0, 'anyOf'),
    ),
    ...atPlaces(
      [
        'enum/if-tag-open/outer/1066',
      ],
      refuseBranch(2, 'oneOf'),
    ),
  },
};
