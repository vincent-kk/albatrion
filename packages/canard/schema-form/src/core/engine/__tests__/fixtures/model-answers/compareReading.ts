import { isDeepStrictEqual } from 'node:util';

import type { FieldNode } from '@/schema-form/core/surface';

import type { ModelAnswer } from '../modelAnswers';
import { readOwn } from './readOwn';
import { spellOutput } from './spellOutput';

/** The load has index zero. An absent field differs from a live field whose value is "~". */
export interface Difference {
  readonly kind: 'different';
  readonly index: number;
  readonly path: string;
  readonly model: unknown;
  readonly engine: unknown;
  readonly error?: string;
}

/** Compare the load or one accepted input, keeping the first divergent live field before checking the output. */
export function compareReading(
  root: FieldNode,
  expected: ModelAnswer['reads'][number],
  index: number,
): Difference | undefined {
  const own = readOwn(root);
  for (const path of new Set([
    ...Object.keys(expected.own),
    ...Object.keys(own),
  ])) {
    const model = expected.own[path];
    const engine = own[path];
    if (!isDeepStrictEqual(engine, model))
      return {
        kind: 'different',
        index,
        path,
        model: model === undefined ? { absent: true } : model,
        engine: engine === undefined ? { absent: true } : engine,
      };
  }
  const engine = spellOutput(root.outputValue);
  const model = expected.output;
  if (!isDeepStrictEqual(engine, model))
    return { kind: 'different', index, path: 'output', engine, model };
  return undefined;
}
