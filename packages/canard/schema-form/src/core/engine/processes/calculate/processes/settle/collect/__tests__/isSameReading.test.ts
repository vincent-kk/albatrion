import { expect, it } from 'vitest';

import { blueprint } from '@/schema-form/core/engine/processes/compile';

import type { Reading } from '../../../../structures/contract/types/calculator';
import { buildGraphInput } from '../../../prepare/utils/buildGraphInput';
import { createCalculator } from '../../../prepare/utils/createCalculator';
import { isSameReading } from '../utils/isSameReading';

/**
 * Every member the comparison has to look at. A member added to `Reading` fails the type check here until it is listed,
 * and a listed member the comparison skips fails the cases below.
 */
const COMPARED_MEMBERS = {
  edge: true,
  typedEdge: true,
  selections: true,
  settings: true,
  written: true,
  hasSeveralShapes: true,
  typedContribution: true,
  activeGatedBranches: true,
  kinds: true,
  namedKinds: true,
  placeTypes: true,
  hasTypeConflict: true,
  conflict: true,
  absentRows: true,
  parentRef: true,
  strategy: true,
  canTakeRows: true,
  value: true,
  output: true,
  source: true,
  extras: true,
  itemCount: true,
  isVisible: true,
  isReadOnly: true,
  isDisabled: true,
  isRequired: true,
  isMisfit: true,
  childRefs: true,
} satisfies Record<Exclude<keyof Reading, 'segments'>, true>;

/** Read the root of a mounted form, whose reading the engine built. */
const readMountedRoot = (): Reading => {
  const engine = createCalculator(
    buildGraphInput(
      blueprint({ type: 'object', properties: { name: { type: 'string' } } }),
    ),
    { initialData: undefined, context: {} },
  );
  if ('unsupported' in engine) throw new Error('The form is not served');
  engine.operate({ kind: 'load', scope: 'mount', value: { name: 'a' } });
  const reading = engine.read(engine.rootRef);
  if (!reading) throw new Error('The mounted root has no reading');
  return reading;
};

it.each(Object.keys(COMPARED_MEMBERS))(
  'tells apart two readings that differ only in %s',
  (member) => {
    const reading = readMountedRoot();
    const changed = { ...reading, [member]: Symbol(member) };
    expect(isSameReading(reading, changed)).toBe(false);
    expect(isSameReading(changed, reading)).toBe(false);
  },
);

it('takes two readings that differ only in their address for the same', () => {
  const reading = readMountedRoot();
  expect(isSameReading(reading, { ...reading })).toBe(true);
  expect(isSameReading(reading, { ...reading, segments: ['moved'] })).toBe(true);
});
