import { isSameContent } from '../readings/isSameContent';
import { compareFlagFacts } from './compareFlagFacts';
import { SNAPSHOT_MEMBERS, type ViewSnapshot } from './readViewSnapshot';

/**
 * Compare the product's snapshot with the frozen walk's, member by member. The directory is
 * compared as ordered entries: first the lifetimes in order, then each reading by content; the
 * flag facts by `compareFlagFacts`.
 * @param product - Snapshot of the product walk
 * @param frozen - Snapshot of the frozen walk
 * @returns One line per differing member, with the lifetime and member name for a reading
 */
export function compareViewSnapshots(
  product: ViewSnapshot,
  frozen: ViewSnapshot,
): string[] {
  const differences: string[] = [];
  for (const member of SNAPSHOT_MEMBERS) {
    if (member === 'flagFacts') {
      differences.push(...compareFlagFacts(product.flagFacts, frozen.flagFacts));
      continue;
    }
    if (member !== 'fields') {
      if (!isSameContent(product[member], frozen[member]))
        differences.push(member);
      continue;
    }
    const productOrder = product.fields.map(([instance]) => instance);
    const frozenOrder = frozen.fields.map(([instance]) => instance);
    if (!isSameContent(productOrder, frozenOrder)) {
      differences.push(`fields order ${JSON.stringify(productOrder)} != ${JSON.stringify(frozenOrder)}`);
      continue;
    }
    for (let ordinal = 0; ordinal < product.fields.length; ordinal++) {
      const [instance, left] = product.fields[ordinal];
      const right = frozen.fields[ordinal][1];
      const names = new Set([...Reflect.ownKeys(left), ...Reflect.ownKeys(right)]);
      if (!isSameContent(Reflect.ownKeys(left), Reflect.ownKeys(right)))
        differences.push(`fields ${instance} key order`);
      for (const name of names)
        if (!isSameContent(Reflect.get(left, name), Reflect.get(right, name)))
          differences.push(`fields ${instance} ${String(name)}`);
    }
  }
  return differences;
}
