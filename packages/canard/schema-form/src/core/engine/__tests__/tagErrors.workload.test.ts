import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import { applyAndSettle } from './fixtures/model-answers/applyAndSettle';
import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { listTagErrors } from './fixtures/listTagErrors';
import { type ModelAnswer, createAnswerSchema } from './fixtures/modelAnswers';

/** The model has no validator, so no answer tells which errors a tag shows. */
const TABLE = fileURLToPath(
  new URL('../../../../tools/model-scenes/boundary-answers.jsonl', import.meta.url),
);

/** Read the tagged forms of an origin. */
const readTagged = (origin: string): ModelAnswer[] =>
  readFileSync(TABLE, 'utf8')
    .split('\n')
    .filter(
      (line) =>
        line.startsWith(`{"name":"${origin}/`) &&
        line.includes('"discriminator"'),
    )
    .map((line) => JSON.parse(line));

/** Build a form, unless the engine refuses it by name: `boundaryAnswers.workload.test.ts` pins the refusals. */
function build(jsonSchema: object, value: unknown): FieldNode | undefined {
  try {
    return buildFieldNodeTree({
      jsonSchema: jsonSchema as never,
      defaultValue: structuredClone(value) as never,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
  } catch (cause) {
    if ((cause as { details?: { refusal?: string } }).details?.refusal)
      return undefined;
    throw cause;
  }
}

it.each([
  { origin: 'around-a-tag', opened: 132, judged: 132 },
  { origin: 'several-ways', opened: 434, judged: 1013 },
  { origin: 'settings-by-way', opened: 28, judged: 12 },
  { origin: 'alternatives-by-way', opened: 148, judged: 114 },
  { origin: 'shared-targets-review', opened: 292, judged: 208 },
])(
  'shows on a tag the errors of its branches only while it chooses none, after every input: $origin',
  async ({ origin, opened, judged }) => {
    let count = 0;
    const readings: string[] = [];
    for (const answer of readTagged(origin)) {
      const schema = createAnswerSchema(answer);
      const root = build(schema, answer.initial);
      if (!root) continue;
      count++;
      for (const step of [undefined, ...answer.steps]) {
        applyAndSettle(() =>
          step
            ? applyAnswerStep(root, structuredClone(step))
            : mountFieldNode(root),
        );
        await root.validate();
        for (const { path, expected, shown } of listTagErrors(root, schema)) {
          readings.push(path);
          expect(shown, `${answer.name}, ${path}`).toEqual(expected);
        }
      }
    }
    expect(count).toBe(opened);
    // A reading without an error on a tag tells nothing, so their number is pinned.
    expect(readings.length).toBe(judged);
  },
);
