import { expect, it } from 'vitest';

import type { StrategyOpening } from '../../types/sourceState';
import { StoreOverlay } from '../../utils/sources/StoreOverlay';
import { captureFirstCheckpoint } from '../utils/checkpoint/captureFirstCheckpoint';

it('retains the first checkpoint opening after the working map changes', () => {
  const opening: StrategyOpening = {
    source: { slot: 'root', path: [], template: 0, value: { value: 1 } },
    load: { scopes: [['value']], anchors: [] },
  };
  const openings = new Map([['root', opening]]);
  const { first } = captureFirstCheckpoint({
    sources: new StoreOverlay(new Map()),
    memory: new StoreOverlay(new Map()),
    completed: new Set([0]),
    view: {
      output: undefined,
      context: {},
      fields: new Map(),
      defaultPlaces: [],
      latentDefaultPlaces: [],
      defaultDependencies: [],
      injects: [],
      resetInteraction: [],
    },
    nextInstance: 1,
    openings,
  });
  openings.delete('root');
  expect(first.openings?.get('root')).toBe(opening);
});
