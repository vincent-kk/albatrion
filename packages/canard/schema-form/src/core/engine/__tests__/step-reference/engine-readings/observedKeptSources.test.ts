import { expect, it } from 'vitest';

import { createEngine } from '../../differential-probe/engine/createEngine';
import { runBoundary } from '../../differential-probe/engine/runBoundary';
import { spySettlement } from '../../differential-probe/engine/spySettlement';
import { runForm } from '../../differential-probe/runForm';
import { readReferenceInactiveSources } from '../readReferenceInactiveSources';
import { step } from '../step';
import type { Schema } from '../types';
import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';

/** One expected listing and restored output for each retained representation. */
const histories: {
  name: string;
  field: Schema;
  source: unknown;
  output: unknown;
  listing: readonly (readonly [string, unknown])[];
}[] = [
  {
    name: 'terminal object',
    field: { type: 'object', options: { terminal: true } },
    source: { x: 2 },
    output: { x: 2 },
    listing: [['/p', { x: 2 }]],
  },
  {
    name: 'branch object',
    field: {
      type: 'object',
      properties: { x: { type: 'number' }, empty: { type: 'number' } },
    },
    source: { x: 2 },
    output: { x: 2 },
    listing: [['/p/x', 2]],
  },
  {
    name: 'packed array',
    field: { type: 'array', items: { type: 'number' } },
    source: [2],
    output: [2],
    listing: [['/p', [2]]],
  },
  {
    name: 'rejected terminal record',
    field: { type: 'number' },
    source: {},
    output: undefined,
    listing: [['/p', {}]],
  },
];

it.each(histories)(
  'lists and restores the $name by its retained route',
  ({ name, field, source, output, listing }) => {
    const schema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        p: { ...field, controls: { active: '../open' } },
      },
    };
    const data = { open: true, p: source };
    const operations = [
      { path: '/open', value: false },
      { path: '/open', value: true },
    ];
    const form = { name, schema, data, operations };
    const load = { kind: 'load', value: data } as const;
    const engine = createEngine(form);
    expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
      threw: false,
    });
    const initial = step(schema, undefined, load);
    expect(
      runBoundary(engine, operations[0], false, undefined).exit,
    ).toStrictEqual({ threw: false });
    const closed = step(schema, initial.state, operations[0]);
    expect(
      engine.root.inactiveValues.map(({ path, value }) => [path, value]),
    ).toStrictEqual(listing);
    expect([...readReferenceInactiveSources(closed.readings)]).toStrictEqual(
      listing,
    );

    expect(
      runBoundary(engine, operations[1], false, undefined).exit,
    ).toStrictEqual({ threw: false });
    const reopened = step(schema, closed.state, operations[1]);
    expect(engine.root.inactiveValues).toStrictEqual([]);
    expect([...readReferenceInactiveSources(reopened.readings)]).toStrictEqual(
      [],
    );
    expect(engine.root.find('/p')?.outputValue).toStrictEqual(output);
    expect(reopened.readings.get('/p')?.output).toStrictEqual(output);

    expect(
      compareStrategyHistory({ ...form, boundaries: 3 }).differences,
    ).toStrictEqual([]);
    const spies = spySettlement();
    try {
      expect(runForm(form, spies).differences).toStrictEqual([]);
    } finally {
      spies.restore();
    }
  },
);
