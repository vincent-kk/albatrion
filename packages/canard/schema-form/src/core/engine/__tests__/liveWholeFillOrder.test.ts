import { expect, it } from 'vitest';

import { FORMS, TARGETS } from './fixtures/liveWholeCases';
import { observeLiveWholeFillOrder } from './fixtures/observeLiveWholeFillOrder';

const ORDERS = ['omit then name', 'name then omit'] as const;

it('keeps the source of the last write to a leaving field', () => {
  for (const order of ORDERS) {
    const expected = {
      value: { on: false, src: 's', end: 'closed' },
      retained:
        order === 'omit then name'
          ? { '/o/y': 'latest', '/o/z': 'mid' }
          : { '/o/z': 'mid' },
      diagnostics: [],
    };
    for (const target of TARGETS)
      for (const form of FORMS)
        expect
          .soft(
            observeLiveWholeFillOrder(order, target, form),
            `${order} / ${target} / ${form}`,
          )
          .toEqual(expected);
  }
});
