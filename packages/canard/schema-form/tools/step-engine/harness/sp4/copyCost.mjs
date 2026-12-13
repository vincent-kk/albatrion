import { createRequire } from 'node:module';

const instructions = createRequire(import.meta.url)('../../out/native/count.node');
for (const width of [64, 256, 1024]) {
  const object = Object.create(null);
  for (let index = 0; index < width; index++) object['p' + index] = index;
  const pairs = Object.entries(object);
  const array = Object.freeze(Object.values(object));
  for (const [label, copy] of [
    ['spread', () => ({ ...object })],
    ['assign into null prototype', () => Object.assign(Object.create(null), object)],
    ['entries', () => Object.entries(object)],
    ['fromEntries', () => Object.fromEntries(pairs)],
    ['values', () => Object.values(object)],
    ['array spread', () => [...array]],
    ['array slice', () => array.slice()],
    ['frozen indexOf', () => array.indexOf(width - 1)],
  ]) {
    for (let index = 0; index < 100; index++) copy();
    let total = 0;
    for (let index = 0; index < 64; index++) {
      global.gc();
      const start = instructions();
      copy();
      total += instructions() - start;
    }
    console.log(width, label, Math.round(total / 64));
  }
}
