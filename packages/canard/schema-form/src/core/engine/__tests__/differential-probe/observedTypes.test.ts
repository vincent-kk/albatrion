import { expect, it, vi } from 'vitest';

import { step } from '../step-reference/step';
import { createEngine } from './engine/createEngine';
import { readPaths } from './engine/readPaths';
import { runBoundary } from './engine/runBoundary';

it('reads solved kinds of an explicit union and a nullable integer', () => {
  const schema = {
    type: 'object',
    properties: {
      x: { type: ['number', 'string'], enum: [1, 'a'] },
      i: { type: 'integer', nullable: true },
    },
  };
  const data = { x: 1, i: 1 };
  const load = { kind: 'load', value: data } as const;
  const reference = step(schema, undefined, load).readings;
  expect(reference.get('/x')?.isLive).toBe(true);
  const engine = createEngine({ name: 'solved types', schema, data });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  const paths = readPaths(engine.root);
  expect(paths.get('/x')?.types).toStrictEqual(['number', 'string']);
  expect(reference.get('/x')?.types).toStrictEqual(['number', 'string']);
  expect(paths.get('/i')?.types).toStrictEqual(['integer', 'null']);
  expect(reference.get('/i')?.types).toStrictEqual(['integer', 'null']);
});

it('reads accepted types independently of the callback schema encoding', () => {
  const schema = {
    type: 'object',
    properties: { x: { enum: [1, 2] }, i: { type: 'integer', nullable: true } },
  };
  const data = { x: 1, i: 1 };
  const load = { kind: 'load', value: data } as const;
  const engine = createEngine({ name: 'callback encoding', schema, data });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  const field = engine.root.find('/x');
  if (!field) throw Error('Missing inferred field');
  const getter = vi
    .spyOn(field, 'jsonSchema', 'get')
    .mockReturnValue({ type: 'string' });
  try {
    const paths = readPaths(engine.root);
    const reference = step(schema, undefined, load).readings;
    // Only a written type excludes null. The historical step infers a restriction from enum.
    expect(paths.get('/x')?.types).toStrictEqual(['number', 'null']);
    expect(reference.get('/x')?.types).toStrictEqual(['number']);
    expect(paths.get('/i')?.types).toStrictEqual(['integer', 'null']);
    expect(reference.get('/i')?.types).toStrictEqual(['integer', 'null']);
  } finally {
    getter.mockRestore();
  }
});
