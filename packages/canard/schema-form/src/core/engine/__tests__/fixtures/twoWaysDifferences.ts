/** The addresses of the shared definition at the four places at which the forms of `two-ways` bring it. */
const FIELDS = {
  field: '/p',
  row: '/p/0',
  tuple: '/p/0',
  below: '/r/next/p',
} as const;
type Place = keyof typeof FIELDS;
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
        form.startsWith('wide-number')
          ? `two-ways/direct/${place}/${form}`
          : `two-ways/${place}/${form}`,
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

/** The places of `names-of-a-null-piece`, with the address at which the field is written there. */
const NULL_PIECE_PLACES = {
  root: '#/properties/p',
  'an object': '#/properties/o/properties/p',
  'a row': '#/properties/l/items/properties/p',
  'a recursion': '#/$defs/T/items/properties/p',
} as const;
const WITH_FIELDS = [
  'one field',
  'two fields',
  'fields of a piece in it',
  'a field with a default',
];
const WITH_ROWS = ['rows', 'a first row', 'rows of objects'];
const INPUTS = [
  'loaded with the piece',
  'loaded without it',
  'loaded without a value',
  'loaded with a scalar',
  'given meanwhile',
  'given as it leaves',
  'given as it comes',
];

/** Name the forms of `names-of-a-null-piece` whose field has a definition as a part and in an open branch. */
const listRefusedParts = (): Record<string, string> =>
  Object.fromEntries(
    ['inside a branch first', 'outside first'].flatMap((order) =>
      Object.entries(NULL_PIECE_PLACES).flatMap(([place, address]) =>
        [...WITH_FIELDS, ...WITH_ROWS].flatMap((stated) => {
          const isMerged = WITH_FIELDS.includes(stated) && ['root', 'an object'].includes(place);
          return [...INPUTS, ...(isMerged ? ['merged meanwhile'] : [])].map((input) => [
            `names-of-a-null-piece/${stated}/by two ways, ${order}/${place}/${input}`,
            `input 0 UNKNOWN_JSON_SCHEMA at ${address}; Specify type explicitly; no nonempty branch union or primitive literal determines this slot.`,
          ]);
        }),
      ),
    ),
  );

/**
 * The forms of `two-ways` and of the ways in `names-of-a-null-piece` that differ from the model, by cause. None of them comes from the
 * ways, except the last cause: a form with a definition of its own for each way differs alike.
 */
export const TWO_WAYS_DIFFERENCES: Record<string, Readonly<Record<string, string>>> = {
  // What a field hands out below a piece of a number that lets the names in it go (step 03).
  'number-piece-output': {
    ...atPlaces(
      [
        'number-piece/plain-open/local/1',
        'number-piece/open-plain/local/25',
        'number-piece/piece-open/local/49',
        'number-piece/open-piece/local/73',
        'number-piece/piece-any/local/97',
        'number-piece/any-piece/local/121',
        'number-piece/open-chosen/local/145',
        'number-piece/chosen-open/local/169',
        'number-piece/inner-piece/local/217',
        'number-piece/inner-chosen/local/241',
        'number-piece/inner-chain/local/265',
        'number-piece/plain-piece/local/289',
        'number-piece/piece-piece/local/313',
        'number-piece/if-piece/local/337',
        'number-piece/else-piece/local/361',
        'number-piece/if-else-piece/local/385',
        'number-piece/tag-open/local/409',
        'number-piece/open-tag/local/433',
        'number-piece/if-open/local/457',
        'number-piece/open-else/local/481',
        'number-piece/tag-piece/local/505',
        'number-piece/tag-if-piece/local/529',
        'number-piece/open-host-open/local/577',
        'number-piece/host-open-piece/local/601',
        'number-piece/plain-host-open/local/625',
        'number-piece/any-chain/local/649',
        'number-piece/conditional-piece/local/769',
        'number-piece/chain-open/local/937',
        'number-piece/chain-piece/local/961',
        'number-piece/plain-open-piece/local/1009',
        'number-piece/piece-any-piece/local/1033',
        'number-piece/if-tag-open/local/1057',
        'number-piece/host-open-tag-else/local/1153',
        'number-piece/open-chosen-piece/local/1177',
        'number-piece/open-plain-any/local/1201',
        'number-piece/piece-plain-inner/local/1297',
        'number-piece/plain-chosen/local/1321',
        'number-piece/plain-open/outer/20002',
        'number-piece/open-plain/outer/20026',
        'number-piece/piece-open/outer/20050',
        'number-piece/open-piece/outer/20074',
        'number-piece/piece-any/outer/20098',
        'number-piece/any-piece/outer/20122',
        'number-piece/open-chosen/outer/20146',
        'number-piece/chosen-open/outer/20170',
        'number-piece/inner-piece/outer/20218',
        'number-piece/inner-chain/outer/20266',
        'number-piece/tag-open/outer/20410',
        'number-piece/open-tag/outer/20434',
        'number-piece/if-open/outer/20458',
        'number-piece/open-else/outer/20482',
        'number-piece/open-host-open/outer/20578',
        'number-piece/host-open-piece/outer/20602',
        'number-piece/any-chain/outer/20650',
        'number-piece/conditional-piece/outer/20770',
        'number-piece/chain-open/outer/20938',
        'number-piece/plain-open-piece/outer/21010',
        'number-piece/piece-any-piece/outer/21034',
        'number-piece/if-tag-open/outer/21058',
        'number-piece/open-chosen-piece/outer/21178',
        'number-piece/open-plain-any/outer/21202',
        'number-piece/piece-plain-inner/outer/21298',
      ],
      () => 'input 1 output',
    ),
    ...atPlaces(
      [
        'number-piece/null-plain/outer/20674',
        'number-piece/null-piece/outer/20698',
        'number-piece/null-conditional-plain/outer/21106',
      ],
      () => 'input 3 output',
    ),
  },
  // The empty place of a row that a list hands out (step 03).
  'empty-row-output': {
    ...atPlaces(
      [
        'null-items/sibling-open/local/867',
        'null-items/open-sibling/local/891',
        'null-items/sibling-piece/local/915',
        'null-items/chain-sibling/local/987',
        'null-items/inner-any-sibling/local/1131',
        'null-items/conditional-sibling-host-open/local/1251',
      ],
      () => 'input 1 output',
    ),
    ...atPlaces(
      [
        'null-items/sibling-open/outer/20868',
        'null-items/open-sibling/outer/20892',
        'null-items/inner-any-sibling/outer/21132',
        'null-items/conditional-sibling-host-open/outer/21252',
      ],
      () => 'input 1 output',
      ['row', 'tuple'],
    ),
  },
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
  // A field beside a closed piece of a number inside a branch, which the model shows.
  'child-beside-a-closed-piece': {
    ...atPlaces(
      [
        'number-piece/inner-any-sibling/local/1129',
        'number-piece/inner-any-sibling/outer/21130',
      ],
      (place) => `input 1 ${FIELDS[place]}/x`,
      ['field', 'row', 'tuple'],
    ),
    ...atPlaces(
      [
        'number-piece/inner-any-sibling/local/1129',
        'number-piece/inner-any-sibling/outer/21130',
      ],
      () => 'input 1 /r/p',
      ['below'],
    ),
    ...atPlaces(
      [
        'wide-number/inner-chosen',
        'wide-number/chosen-inner',
        'wide-number/piece-inner',
        'wide-number/open-chosen',
        'wide-number/any-piece',
        'wide-number/piece-open-piece',
        'wide-number/chain-open',
      ],
      (place) => `input 1 ${FIELDS[place]}/y`,
    ),
    ...atPlaces(
      [
        'wide-number/types-piece',
      ],
      (place) => `input 4 ${FIELDS[place]}/y`,
    ),
  },
  // A field that takes the kinds of the first declaration, also while that one does not apply.
  'kinds-of-a-closed-piece': {
    ...atPlaces(
      [
        'object-piece/null-open/outer/722',
      ],
      (place) => `input 4 ${FIELDS[place]}/x`,
    ),
    ...atPlaces(
      [
        'null-piece/sibling-open/outer/864',
      ],
      () => 'input 4 Missing behavior for null/branch',
    ),
    ...atPlaces(
      [
        'null-items/sibling-open/outer/20868',
      ],
      () => 'input 4 Missing behavior for null/branch',
      ['below', 'field'],
    ),
    ...atPlaces(
      [
        'number-piece/sibling-open/outer/20866',
      ],
      () => 'input 4 Missing behavior for number/branch',
    ),
  },
  // A definition that is a part of the field and stands in an open branch beside it is taken for a recursion.
  'part-taken-for-a-recursion': listRefusedParts(),
};
