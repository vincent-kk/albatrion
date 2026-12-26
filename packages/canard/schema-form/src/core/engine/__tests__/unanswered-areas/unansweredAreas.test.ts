import { expect, it } from 'vitest';

import { createRandom } from '../fixtures/createRandom';
import { addUnrelatedData } from './fixtures/addUnrelatedData';
import {
  type CheckedSources,
  createSourceCheck,
} from './fixtures/listUncoveredOutputs';
import { type Form, type InputReading, playForm } from './fixtures/playForm';
import { playWithWrites } from './fixtures/playWithWrites';
import { addUnrelatedFields, omitUnrelated } from './fixtures/unrelatedData';

const NUMBER = { type: 'number' };
/** Rows with a condition and a formula that appear with rows as their default. */
const FORM: Form = {
  name: 'default rows with a formula',
  schema: {
    type: 'object',
    properties: {
      on: NUMBER,
      rows: {
        type: 'array',
        default: [{ x: 1 }, { x: 2 }],
        controls: { active: '/on === 1' },
        items: {
          type: 'object',
          properties: {
            x: NUMBER,
            d: { ...NUMBER, controls: { derived: '@.pass(../x)' } },
          },
          allOf: [
            {
              controls: { active: './x === 1' },
              properties: { v: { ...NUMBER, default: 3 } },
            },
          ],
        },
      },
    },
  },
  initial: { on: 0 },
  steps: [
    { merge: { on: 1 } },
    { set: [['rows', 1, 'x'], '1'] },
    { merge: { on: 0 } },
    { overwrite: { on: 1, rows: [{ x: 4, w: 5 }] } },
  ],
};
/** No input of the form ends with an error. */
const APPLIED_INPUTS = [0, ...FORM.steps].map(() => undefined);
const createContext = () => ({ pass: (value: unknown) => value });
/** What the model answers when the rows are written instead: it takes no default with rows. */
const OUTPUTS = [
  { on: 0 },
  {
    on: 1,
    rows: [
      { x: 1, d: 1, v: 3 },
      { x: 2, d: 2 },
    ],
  },
  {
    on: 1,
    rows: [
      { x: 1, d: 1, v: 3 },
      { x: 1, d: 1, v: 3 },
    ],
  },
  { on: 0 },
  { on: 1, rows: [{ x: 4, w: 5, d: 4 }] },
];

it('gives an array its default rows, whatever data no expression reads is beside it', () => {
  const plain = playForm(FORM, createContext);
  if (typeof plain === 'string') throw new Error(plain);
  expect(plain.map(({ output }) => output)).toEqual(OUTPUTS);
  for (let seed = 0; seed < 20; seed++)
    expect(
      omitUnrelated(
        playForm(
          addUnrelatedData(FORM, createRandom(seed)),
          createContext,
        ) as InputReading[],
      ),
    ).toEqual(plain);
});

it('refuses the writes of a formula and shows what it shows without them', () => {
  const form = { ...FORM, schema: addUnrelatedFields(FORM.schema) };
  const play = playWithWrites(form, () => true);
  if (typeof play === 'string') throw new Error(play);
  const both = ['', '/unrelatedNumber'];
  // The formula is not reached while its rows are hidden.
  expect(play.written).toEqual([[], both, both, [], both]);
  expect(play.reported).toEqual(play.written);
  expect(play.given).toEqual(play.wanted);
  expect(play.wanted.map(({ failure }) => failure)).toEqual(APPLIED_INPUTS);
});

it('holds in the source of an array what the array shows', () => {
  const {
    default: _rows,
    items,
    ...rows
  } = (FORM.schema.properties as any).rows;
  const properties = { ...items.properties, n: { type: ['string', 'null'] } };
  const form = {
    ...FORM,
    schema: {
      ...FORM.schema,
      properties: {
        on: NUMBER,
        rows: { ...rows, items: { type: 'object', properties } },
      },
    },
    initial: { on: 1, rows: [{ x: '1', n: null }, { n: 2 }] },
  };
  const checkSources = createSourceCheck(form.schema);
  const checked: CheckedSources[] = [];
  const readings = playForm(form, undefined, (root) =>
    checked.push(checkSources(root)),
  );
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ failure }) => failure)).toEqual(APPLIED_INPUTS);
  // The third step hides the rows, and the last writes `x` and the undeclared `w`.
  expect(checked).toEqual(
    [3, 3, 4, 0, 2].map((compared) => ({ compared, uncovered: [] })),
  );
});
