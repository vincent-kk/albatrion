/** Begins the name of an object. No decision has it in its text. */
const OBJECT_MARK = '&';
/** The number of each object that was named. It keeps none of them alive. */
const numbers = new WeakMap<object, number>();
/** The number of the last object that got one. */
let count = 0;

/**
 * Name a value so that two names are equal exactly when the values are the same one: an object by a number of its own, whatever it
 * holds, and anything else by its text.
 * @param fact - A decision, or where a declaration stands.
 */
export function nameFact(fact: unknown): string {
  if (typeof fact !== 'object' || fact === null) return String(fact);
  const number = numbers.get(fact) ?? count++;
  numbers.set(fact, number);
  return OBJECT_MARK + number;
}
