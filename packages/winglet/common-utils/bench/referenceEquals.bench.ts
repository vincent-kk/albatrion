import { bench, describe } from 'vitest';

import { equals, stableEquals } from '@/common-utils';

/** Equal public fields on distinct instances must still compare by identity. */
class Sample {
  readonly value = 1;
}

const instances = [new Sample(), new Sample()];
const urls = [new URL('https://example.org'), new URL('https://example.org')];
const maps = [
  new Map([['key', { value: 1 }]]),
  new Map([['key', { value: 1 }]]),
];

for (const [name, compare] of Object.entries({ equals, stableEquals })) {
  describe(name, () => {
    bench('distinct class instances', () => {
      compare(instances[0], instances[1]);
    });
    bench('equal Map values', () => {
      compare(maps[0], maps[1]);
    });
    bench('distinct URLs', () => {
      compare(urls[0], urls[1]);
    });
  });
}
