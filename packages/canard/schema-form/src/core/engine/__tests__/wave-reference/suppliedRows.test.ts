import { describe, expect, it } from 'vitest';

import { createRandom } from '../fixtures/createRandom';
import { generateWaveForm } from '../fixtures/generateWaveForm';
import { type Raw, keyOf } from './algebra';
import { MODEL_HOST } from './fixtures/modelHost';
import { toInput } from './fixtures/sceneInput';
import { createWaveForm } from './waveForm';

const load = (schema: unknown, initial: unknown) =>
  createWaveForm(schema as Raw, initial as Raw, MODEL_HOST, 64);
const openRows = {
  type: 'object',
  properties: { rows: { type: 'array', items: { type: 'object' } } },
};

describe('rows an object edit supplies', () => {
  it.each([
    [{ set: [['rows', 0], { x: 2, y: 3 }] }, [{ x: 2, y: 3 }, { z: 1 }]],
    [{ set: ['rows', [{ x: 4 }]] }, [{ x: 4 }]],
    [{ overwrite: { rows: [{ x: 4 }] } }, [{ x: 4 }]],
    [{ merge: { rows: [{ y: 5 }, 7] } }, [{ y: 5 }, undefined]],
  ])('replaces the undeclared keys of a row on %j', (step, rows) => {
    const form = load(openRows, { rows: [{ x: 1 }, { z: 1 }] });
    form.submit(toInput(step as never));
    expect(form.output()).toStrictEqual({ rows });
  });

  it('starts the rows over inside an object that is written whole', () => {
    const form = load(
      { type: 'object', properties: { o: openRows, a: { type: 'number' } } },
      { a: 1, o: { rows: [{ x: 1 }], kept: 1 } },
    );
    form.submit(toInput({ merge: { o: { rows: [{ y: 2 }] } } } as never));
    expect(form.output()).toStrictEqual({
      a: 1,
      o: { rows: [{ y: 2 }], kept: 1 },
    });
    form.submit(toInput({ overwrite: { o: { rows: [{ z: 3 }] } } } as never));
    expect(form.output()).toStrictEqual({ o: { rows: [{ z: 3 }] } });
  });

  it('settles a merged array as a replacement of the whole array', () => {
    let compared = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { schema, initial, inputs } = generateWaveForm(createRandom(seed), {
        gates: true,
        injections: true,
        fragments: true,
        output: true,
      });
      if (schema.properties.rows === undefined) continue;
      const items = (inputs.find(
        (input) => input.type === 'array' && input.edit.type === 'replace',
      ) as any)?.edit.items ?? [{ q: 2, u: 1 }, undefined];
      const forms = [load(schema, initial), load(schema, initial)] as const;
      if ('failure' in forms[0].loaded) continue;
      for (const input of inputs)
        for (const form of forms)
          form.submit(input);
      if (!forms[0].read(['rows']).isActive) continue;
      const outcomes = [
        forms[0].submit({
          type: 'array',
          path: ['rows'],
          edit: { type: 'replace', items },
        }),
        forms[1].submit({ type: 'merge', value: { rows: items } }),
      ].map((outcome) =>
        'waves' in outcome
          ? outcome.waves.map(({ state, derived, injected }) => ({
              fields: [...state.layout.keys()].map((key) => [
                key,
                forms[0].read(JSON.parse(key), state),
              ]),
              held: [...state.held].sort(),
              requests: [derived, injected].map((list) =>
                list.map(({ path, value }) => [keyOf(path), value]),
              ),
            }))
          : outcome,
      );
      expect(outcomes[1], 'seed ' + seed).toStrictEqual(outcomes[0]);
      expect(forms[1].output()).toStrictEqual(forms[0].output());
      compared++;
    }
    expect(compared).toBeGreaterThan(80);
  }, 30_000);
});
