import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { LayoutRegisters } from '../utils/graph/settleLayout/registers/LayoutRegisters';
import { settleLayout } from '../utils/graph/settleLayout';
import { makeSolveInput } from './makeSolveInput';

/** A type selector reads the raw field only after its admission is decided. */
const typed = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    p: {
      type: ['string', 'number'],
      controls: { active: '../enabled' },
    },
  },
  allOf: [
    {
      controls: { active: 'typeof ./p === "string"' },
      properties: { p: { type: 'number' } },
    },
  ],
};

it('resolves admission before a raw type selector in either compatible order', () => {
  const source = { enabled: true, p: '7' };
  const input = makeSolveInput(typed, source);
  const expected = step(typed, undefined, {
    kind: 'load',
    value: source,
  }).readings.get('')?.output;
  expect(expected).toEqual({ enabled: true, p: 7 });
  const actual = calculateSolution(input, true);
  expect(actual).toEqual(solve(input));
  expect(actual.kind === 'solved' && actual.view.output).toEqual(expected);
});

it('follows the reference when projection omits the exact raw type target', () => {
  const source = { enabled: true, p: '' };
  const result = solve(makeSolveInput(typed, source));
  const expected = step(typed, undefined, { kind: 'load', value: source });
  expect(expected.readings.get('/p')?.types).toEqual(['number']);
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(
    [...result.view.fields.values()].find(
      ({ context }) => context.dataPath === '/p',
    )?.types,
  ).toEqual(expected.readings.get('/p')?.types);
});

it('reads an exact target’s array source through its own trailing omission', () => {
  const schema = {
    type: 'object',
    properties: {
      trim: { type: 'boolean' },
      p: { type: ['array', 'string'], items: { type: ['string', 'null'] } },
    },
    allOf: [
      {
        controls: { active: 'typeof ./p === "object"' },
        properties: { p: { type: 'array' } },
      },
      {
        controls: { active: './trim' },
        properties: { p: { options: { omitTrailingEmpty: true } } },
      },
    ],
  };
  const value = { trim: true, p: [null] };
  const reference = step(schema, undefined, { kind: 'load', value });
  const expected = reference.readings.get('/p')?.types;
  expect(expected).toEqual(['array']);

  const input = makeSolveInput(schema, value);
  const forward = solve(input);
  expect(forward.kind).toBe('solved');
  if (forward.kind !== 'solved') throw new Error('Expected solution');
  expect(
    [...forward.view.fields.values()].find(
      ({ context }) => context.dataPath === '/p',
    )?.types,
  ).toEqual(expected);
  expect(calculateSolution(input, true)).toEqual(forward);
});

it('does not evaluate an inner condition when its enclosing clause is off', () => {
  const schema = {
    type: 'object',
    properties: { enabled: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './enabled' },
        allOf: [
          {
            controls: { active: '@.check()' },
            properties: { branch: { type: 'string' } },
          },
        ],
      },
    ],
  };
  const source = { enabled: false, branch: 'held' };
  const context = {
    check() {
      throw new Error('enclosing condition is off');
    },
  };
  const actual = solve({ ...makeSolveInput(schema, source), context });
  const reference = step(schema, undefined, {
    kind: 'load',
    value: source,
    context,
  });
  expect(reference.failures).toBeUndefined();
  expect(actual.evaluations.filter(({ error }) => error)).toEqual([]);
});

it('reads an earlier raw type target through trailing omission', () => {
  const schema = {
    type: 'object',
    properties: {
      t: { type: 'boolean' },
      arr: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        prefixItems: [{ type: ['string', 'null'] }, { type: 'string' }],
        allOf: [
          {
            controls: { active: './0 === null' },
            prefixItems: [{ type: 'null' }],
          },
          {
            prefixItems: [
              {},
              {
                type: 'string',
                controls: { derived: '../../t === true ? "x" : ""' },
              },
            ],
          },
        ],
      },
    },
  };
  const source = { t: false, arr: [null, 'x'] };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { ...source, t: true },
  });
  const reference = step(schema, loaded.state, { path: '/t', value: false });
  const input = makeSolveInput(schema, source);
  const expected = reference.readings.get('/arr/0')?.types;
  expect(expected).toEqual(['null']);
  for (const reversed of [false, true]) {
    const actual = calculateSolution(input, reversed);
    if (actual.kind !== 'solved') throw new Error('Expected complete solution');
    expect(
      [...actual.view.fields.values()].find(
        ({ context }) => context.dataPath === '/arr/0',
      )?.types,
    ).toEqual(expected);
  }
});

it('settles an exact target’s empty value option before reading its raw value', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      keep: { type: 'boolean' },
    },
    allOf: [
      {
        controls: { active: './p === ""' },
        properties: { p: { type: 'string' } },
      },
      {
        controls: { active: './keep' },
        properties: { p: { options: { omitEmpty: false } } },
      },
    ],
  };
  const source = { p: '', keep: true };
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(reference.readings.get('/p')?.types).toEqual(['string']);
  const input = makeSolveInput(schema, source);
  for (const reversed of [false, true]) {
    const actual = calculateSolution(input, reversed);
    if (actual.kind !== 'solved') throw new Error('Expected complete solution');
    expect(
      [...actual.view.fields.values()].find(
        ({ context }) => context.dataPath === '/p',
      )?.types,
    ).toEqual(reference.readings.get('/p')?.types);
  }
});

it('reads an exact item target through its containing array’s selected omission', () => {
  const schema = {
    type: 'object',
    properties: {
      trim: { type: 'boolean' },
      arr: {
        type: 'array',
        prefixItems: [{ type: ['string', 'null'] }],
        allOf: [
          {
            controls: { active: './0 === null' },
            prefixItems: [{ type: 'null' }],
          },
        ],
      },
    },
    allOf: [
      {
        controls: { active: './trim' },
        properties: { arr: { options: { omitTrailingEmpty: true } } },
      },
    ],
  };
  const source = { trim: true, arr: [null] };
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(reference.readings.get('/arr/0')?.types).toEqual(['null']);
  const input = makeSolveInput(schema, source);
  for (const reversed of [false, true]) {
    const actual = calculateSolution(input, reversed);
    if (actual.kind !== 'solved') throw new Error('Expected complete solution');
    expect(
      [...actual.view.fields.values()].find(
        ({ context }) => context.dataPath === '/arr/0',
      )?.types,
    ).toEqual(reference.readings.get('/arr/0')?.types);
  }
});

it('reads raw only for the type target of a shared selector', () => {
  const schema = {
    type: 'object',
    properties: { p: { type: ['string', 'number'] } },
    allOf: [
      {
        controls: { active: 'typeof ./p === "string"' },
        properties: { p: { type: 'number' }, q: { type: 'string' } },
      },
    ],
  };
  const source = { p: '2', q: 'x' };
  const expected = step(schema, undefined, { kind: 'load', value: source });
  const actual = solve(makeSolveInput(schema, source));
  expect(expected.readings.get('')?.output).toEqual({ p: 2 });
  if (actual.kind !== 'solved') throw new Error('Expected complete solution');
  expect(actual.view.output).toEqual(expected.readings.get('')?.output);
  expect(
    [...actual.view.fields.values()].map(({ context }) => context.dataPath),
  ).not.toContain('/q');
});

it('keeps a scoped fields gate as a raw writer for its typed reference overlay', () => {
  const schema = {
    $ref: '#/$defs/box',
    controls: {
      active: '@.owner',
      fields: [
        { targets: ['p'], controls: { active: 'typeof ./p === "string"' } },
      ],
    },
    $defs: {
      box: { type: 'object', properties: { p: { $ref: '#/$defs/value' } } },
      value: { type: 'string' },
    },
  };
  const input = {
    ...makeSolveInput(schema, { p: 'value' }),
    context: { owner: true },
  };
  const result = settleLayout(
    {
      input,
      expressions: new Map(
        input.blueprint.expressions.map((entry) => [entry.schemaPath, entry]),
      ),
      arrayPositions: new Map(),
      recursivePositions: new Map(),
      decisions: new LayoutRegisters(),
      computed: new LayoutRegisters(),
      tupleEvaluations: new Map(),
    },
    new Map(),
    false,
  );
  const gate = result.equations.find(
    (equation) =>
      equation.kind === 'gate' &&
      equation.rule.rawTarget === '/p' &&
      equation.rule.gate.schemaPath === '#/controls/fields/0/controls/active',
  );
  if (gate?.kind !== 'gate') throw new Error('Expected an exact raw gate');
  expect(gate.rawTargets).toEqual(new Set(['/p']));
});
