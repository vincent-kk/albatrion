import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { type ModelAnswer, readModelAnswers } from './fixtures/modelAnswers';

type Form = ReturnType<typeof nodeFromJSONSchema>;
type Path = readonly string[];

/** The addresses of the `kinds` forms whose type depends on `on`, and the object around two of them. */
const PATHS: readonly Path[] = [['c'], ['d'], ['b'], ['b', 'c'], ['b', 'd']];

const open = ({ schema }: ModelAnswer, defaultValue: unknown): Form =>
  nodeFromJSONSchema({
    jsonSchema: structuredClone(schema) as any,
    defaultValue: structuredClone(defaultValue) as any,
  });
const readAt = (value: any, path: Path): unknown =>
  path.reduce((record, key) => record?.[key], value);

/** Copy a value with another one at an address. */
function replaceAt(value: any, [key, ...rest]: Path, next: unknown): any {
  const { [key!]: former, ...others } = value ?? {};
  const placed = rest.length ? replaceAt(former, rest, next) : next;
  return placed === undefined ? others : { ...others, [key!]: placed };
}

/** Read an address now and under each type it can take, so that what is hidden counts too. */
const readEveryType = (root: Form, path: Path): unknown[] => [
  readAt(root.outputValue, path),
  ...[1, 2, 3, 1].map((on) => {
    root.find('/on')!.setValue(on as never);
    return readAt(root.outputValue, path);
  }),
];

it('resets a field to what a load of the same form gives it', () => {
  const different: unknown[] = [];
  let resets = 0;
  for (const answer of readModelAnswers()) {
    if (!String(answer.name).startsWith('kinds')) continue;
    try {
      open(answer, answer.initial);
    } catch (error) {
      // Only a form the engine does not serve yet is left out.
      expect((error as any).details?.refusal).toBeTypeOf('string');
      continue;
    }
    for (let count = 0; count <= answer.steps.length; count++)
      for (const path of PATHS) {
        const root = open(answer, answer.initial);
        for (const step of answer.steps.slice(0, count))
          applyAnswerStep(root as any, step);
        const node = root.find('/' + path.join('/'));
        if (!node) continue;
        const data = replaceAt(
          root.outputValue,
          path,
          readAt(answer.initial, path),
        );
        node.resetSubtree();
        const given = readEveryType(root, path);
        const wanted = readEveryType(open(answer, data), path);
        resets++;
        if (JSON.stringify(given) !== JSON.stringify(wanted))
          different.push([answer.name, count, path.join('/'), given, wanted]);
      }
  }
  expect({ different, resets }).toEqual({ different: [], resets: 719 });
});
