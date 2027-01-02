import { expectTypeOf, it } from 'vitest';

import type { FormHandle } from '../components/FormCore';

it('WRITE-015 LANDING-039 reset and rebuild take no option', () => {
  expectTypeOf<Parameters<FormHandle['reset']>>().toEqualTypeOf<[]>();
  expectTypeOf<Parameters<FormHandle['rebuild']>>().toEqualTypeOf<[]>();
});
