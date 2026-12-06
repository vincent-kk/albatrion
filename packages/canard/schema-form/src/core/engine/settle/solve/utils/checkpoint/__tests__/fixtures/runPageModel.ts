import { PageVersion } from '../../PageVersion';
import { createRandom } from './utils/createRandom';
import { readCountViolations } from './utils/readCountViolations';

/** Addresses the model draws from: dense low cells, every leaf's bit 31, compressed spines and addresses past 2^31. */
const addresses = [
  ...Array.from({ length: 96 }, (_, index) => index),
  127, 128, 159, 1_023, 1_024, 1_055, 32 ** 3 - 1, 32 ** 3, 32 ** 3 + 31,
  2 ** 31 - 1, 2 ** 31, 2 ** 31 + 31, 2 ** 32 + 31,
];

/**
 * Run a seeded random sequence of writes and seals on a page store against a plain map model.
 * After every step it compares every read of the editor and of every earlier sealed version with the
 * model; on a counted store it also checks every internal count and `readFirstFree`.
 * @param isCounted - Whether the store keeps occupancy counts
 * @param seed - Seed of the random sequence
 * @param steps - Number of steps
 * @returns Violations (at most the first few) and how many versions were sealed.
 */
export function runPageModel(isCounted: boolean, seed: number, steps: number): { violations: string[]; seals: number } {
  const random = createRandom(seed);
  const pick = <Item>(items: readonly Item[]) => items[Math.floor(random() * items.length)];
  const model = new Map<number, object>();
  let editor = new PageVersion<object>(undefined, isCounted).edit();
  const sealed: { version: PageVersion<object>; model: ReadonlyMap<number, object> }[] = [];
  const violations: string[] = [];
  for (let step = 0; step < steps && violations.length < 5; step++) {
    const choice = random();
    const occupied = [...model.keys()];
    const empty = addresses.filter((address) => !model.has(address));
    if (choice < 0.35 && empty.length) {
      const address = pick(empty);
      model.set(address, {});
      editor.write(address, model.get(address));
    } else if (choice < 0.55 && occupied.length) {
      const address = pick(occupied);
      model.set(address, {});
      editor.write(address, model.get(address));
    } else if (choice < 0.8 && occupied.length) {
      const address = pick(occupied);
      model.delete(address);
      editor.write(address, undefined);
    } else if (choice < 0.96 && empty.length) editor.write(pick(empty), undefined);
    else {
      const version = editor.seal();
      sealed.push({ version, model: new Map(model) });
      if (random() < 0.5) editor = version.edit();
    }
    for (const address of addresses)
      if (editor.read(address) !== model.get(address)) violations.push(`step ${step}: editor reads ${address} wrong`);
    sealed.forEach(({ version, model: expected }, index) => {
      for (const address of addresses)
        if (version.read(address) !== expected.get(address)) violations.push(`step ${step}: version ${index} reads ${address} wrong`);
    });
    if (!isCounted) continue;
    readCountViolations(Reflect.get(editor, '__root__'), violations);
    let free = 0;
    while (model.has(free)) free++;
    const found = editor.readFirstFree();
    if (found !== free) violations.push(`step ${step}: readFirstFree ${found}, least free ${free}`);
  }
  return { violations: violations.slice(0, 5), seals: sealed.length };
}
