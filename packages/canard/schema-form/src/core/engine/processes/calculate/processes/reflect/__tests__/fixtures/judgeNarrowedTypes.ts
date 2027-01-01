import type { NarrowedForm, TypeName } from './narrowedForms';

/** What the contracts of `prepare` and `reflect` say about a field while some of its pieces apply. Written from them, not from the engine. */
interface Verdict {
  /** The types that a value can have; empty in a conflict. */
  readonly taken: readonly TypeName[];
  /** Whether the types share no value. */
  readonly isConflict: boolean;
  /** The positions of the pieces that stay; all that apply without a conflict. */
  readonly staying: readonly number[];
  /** The types that those which stay leave. */
  readonly left: readonly TypeName[];
  /** Whether the alternatives give way, so no form without them has the same nodes. */
  readonly isWithoutAlternatives: boolean;
  /** Whether a declaration gives a place for what is left. Without one the container stays. */
  readonly hasPlace: boolean;
  /** The types without children of each declaration that stays; a field without children has the place of one of them. */
  readonly givers: readonly (readonly TypeName[])[];
  /** Whether the contracts leave open which types stay: the alternatives hide a type that another piece gives a place. */
  readonly isOpen: boolean;
}

const isContainer = (name: TypeName) => name === 'object' || name === 'array';

/** Intersect types in the order of the first list. A number takes an integer. */
export const meetTypes = (left: readonly TypeName[] | undefined, right: readonly TypeName[]): readonly TypeName[] => {
  if (!left) return right;
  return left.flatMap((name): TypeName[] => {
    if (right.includes(name)) return [name];
    const isNumber = (name === 'number' && right.includes('integer')) || (name === 'integer' && right.includes('number'));
    return isNumber ? ['integer'] : [];
  });
};

/**
 * List the places that a type has. Null has an input nowhere. The alternatives always apply and hide what they leave out. A type of one
 * container alone keeps its node, which reports the conflict.
 */
const listPlaces = (types: readonly TypeName[], { base, alternatives }: NarrowedForm): readonly TypeName[] => {
  const named = types.filter((name) => name !== 'null');
  if (!named.some(isContainer)) return named;
  // Children without a type make the field a container, which has no place for the other kinds of a type.
  if ('properties' in base || 'items' in base) return named.filter(isContainer);
  if (!alternatives) return named;
  const shown = named.filter((name) => meetTypes([name], alternatives).length > 0);
  return shown.length === 0 && named.length === 1 ? named : shown;
};

/**
 * Judge a field.
 * @param form - The field.
 * @param switches - Which pieces apply.
 */
export const judgeNarrowedTypes = (form: NarrowedForm, switches: readonly boolean[]): Verdict => {
  const { base, alternatives, literals } = form;
  const pieces = form.pieces.map((types, index) => (literals[index] ? [] : types));
  // A literal gives the field a node of null alone, unless a type of the address is a container.
  const isNullNode = ('const' in base || 'enum' in base) && !pieces.flat().some(isContainer);
  const applying = pieces.map((types, index) => ({ types, index })).filter(({ index }) => switches[index] && !literals[index]);
  const lists = [...applying.map(({ types }) => types), ...(alternatives ? [alternatives] : [])];
  const taken = lists.reduce<readonly TypeName[] | undefined>(meetTypes, undefined);
  const isConflict = taken?.length === 0;
  const scalars = (types: readonly TypeName[]) => types.filter((name) => name !== 'null' && !isContainer(name));
  // Children without a type make the field a container, where a type that names a container gives no other place.
  const hasChildren = 'properties' in base || 'items' in base;
  const hasPlaceFor = (types: readonly TypeName[]) =>
    types.some(isContainer) || lists.some((list) => !(hasChildren && list.some(isContainer)) && meetTypes(scalars(types), list).length > 0);
  if (!isConflict) {
    const left = taken ?? [];
    return { taken: left, isConflict, staying: applying.map(({ index }) => index), left, isWithoutAlternatives: false, hasPlace: hasPlaceFor(left), givers: lists.map(scalars), isOpen: false };
  }
  const staying: number[] = [];
  let left: readonly TypeName[] | undefined;
  let places: readonly TypeName[] = [];
  let isWithoutAlternatives = alternatives !== undefined;
  for (const { types, index } of [...applying, ...(alternatives ? [{ types: alternatives, index: -1 }] : [])]) {
    const inputs = index < 0 ? types.filter((name) => name !== 'null') : listPlaces(types, form);
    const own: readonly TypeName[] = isNullNode && types.includes('null') ? [...inputs, 'null'] : inputs;
    const shared = meetTypes(left, types);
    const isShown = own.length > 0 && meetTypes([...new Set([...places, ...own])], shared).length > 0;
    if (!isShown) continue;
    places = [...places, ...own];
    left = shared;
    if (index < 0) isWithoutAlternatives = false;
    else staying.push(index);
  }
  const given = pieces.filter((piece) => !piece.some(isContainer)).flat();
  const isOpen = alternatives !== undefined && applying.some(({ types }) => types.some(isContainer) && meetTypes(types, given).length > 0);
  const givers = [...staying.map((index) => pieces[index]), ...(alternatives && !isWithoutAlternatives ? [alternatives] : [])].map(scalars);
  return { taken: [], isConflict, staying, left: left ?? [], isWithoutAlternatives, hasPlace: hasPlaceFor(left ?? []), givers, isOpen };
};
