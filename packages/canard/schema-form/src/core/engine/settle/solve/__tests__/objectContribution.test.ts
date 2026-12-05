import { expect, it } from 'vitest';

import { readOutput } from '../../utils/readings/readOutput';
import { assembleObject } from '../utils/projection/assembleObject';
import { readObjectContribution } from '../utils/projection/assembleFieldProjection/objectProjection';
import { indexObjectRoutes } from '../utils/projection/assembleFieldProjection/objectRoutes';

it('resolves an opaque own key only when assembly includes it', () => {
  const extras = Object.defineProperty({ visible: 1 }, 'hidden', { value: 2 });
  const observe = (order: readonly string[], name: string) => {
    const result = readObjectContribution({
      extras,
      routes: indexObjectRoutes([], [], order, ''),
      childAt: () => undefined,
    }, name);
    expect(result).toEqual({ value: readOutput(assembleObject([], [], order, extras), '/' + name) });
  };
  observe([], 'visible');
  observe([], 'hidden');
  observe(['hidden'], 'hidden');
  observe([], 'toString');
});
