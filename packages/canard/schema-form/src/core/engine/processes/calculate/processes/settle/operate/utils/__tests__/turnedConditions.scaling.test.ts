import { expect, it } from 'vitest';

import { compileForm, createEngineState } from './fixtures/createEngineState';
import { NUMBER, run } from './fixtures/drawnInputs';

const piece = { $ref: '#/$defs/piece' };

/**
 * Turn one condition off and on again in a form whose rows take one definition by several pieces, each with a condition. Turning one
 * changes how the declarations around the rows stand to each other, which is told to the whole group at once.
 * @param count - How many pieces bring the definition.
 * @returns How many decisions are asked again for each of the two inputs, with the facts that they read.
 */
function countAskedAgain(count: number): number[] {
  const flags = Array.from({ length: count }, (_, at) => `c${at}`);
  const compiled = compileForm({
    type: 'object',
    properties: { ...Object.fromEntries(flags.map((flag) => [flag, NUMBER])), top: piece },
    $defs: {
      piece: {
        type: ['object', 'null'],
        properties: { v: NUMBER },
        allOf: flags.map((flag) => ({
          controls: { active: `/${flag} === 1` },
          properties: { next: piece, rows: { type: 'array', items: piece } },
        })),
      },
    },
  } as Parameters<typeof compileForm>[0]);
  let asked = 0;
  for (const { formula } of compiled.facts.keys())
    formula.forEach((decide, local) => {
      if (decide)
        formula[local] = (facts) => {
          asked += 1 + facts.length;
          return decide(facts);
        };
    });
  const engine = createEngineState(compiled);
  const rows = Array.from({ length: 4 }, (_, v) => ({ v, next: null }));
  run(engine, {
    kind: 'load',
    scope: 'mount',
    value: { ...Object.fromEntries(flags.map((flag) => [flag, 1])), top: { v: 1, rows, next: null } },
  });
  const turn = (value: number) => {
    asked = 0;
    const { kind } = run(engine, {
      kind: 'write',
      target: { segments: ['c5'] },
      value,
      mode: 'replace',
      origin: 'input',
    });
    expect(kind).toBe('settled');
    return asked;
  };
  turn(0);
  turn(1);
  return [turn(0), turn(1)];
}

it('asks again as much as there are pieces when one condition turns, and not as much as their square', () => {
  const [few, many] = [12, 24].map(countAskedAgain);
  few.forEach((asked, at) => {
    expect(asked).toBeGreaterThan(12);
    expect(many[at] / asked).toBeLessThan(2.1);
  });
});
