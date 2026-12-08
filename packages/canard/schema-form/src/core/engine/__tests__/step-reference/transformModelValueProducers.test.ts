import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { transformModelValueProducers } from './fixtures/defaultReplay/transformModelValueProducers';

it('rejects a second product expression matching a single registered anchor', () => {
  const file = 'core/engine/settle/solve/utils/projection/projectValue.ts';
  const source = readFileSync(new URL('../../settle/solve/utils/projection/projectValue.ts', import.meta.url), 'utf8');
  const duplicate = source + '\nconst other = () => {\n  return isArray(candidate) ? candidate : value;\n};\n';
  expect(() => transformModelValueProducers(duplicate, file, './recorder')).toThrow('expected 1, found 2');
});
