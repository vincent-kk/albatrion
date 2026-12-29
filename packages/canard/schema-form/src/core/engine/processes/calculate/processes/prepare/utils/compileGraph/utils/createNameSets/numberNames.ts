/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type NumbersByName = Map<string, number>;

/**
 * Number the names of some lists: all first ones before all second ones, each at the first place it has.
 * @param lists - The lists.
 */
export function numberNames(
  lists: readonly (readonly string[])[],
): ReadonlyMap<string, number> {
  const numbers: NumbersByName = new Map();
  let rest = lists;
  for (let place = 0; rest.length > 0; place++) {
    rest = rest.filter(({ length }) => length > place);
    for (const { [place]: name } of rest)
      if (!numbers.has(name)) numbers.set(name, numbers.size);
  }
  return numbers;
}
