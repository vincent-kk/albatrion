import { describe, expect, it } from 'vitest';
import { generateOracleCase } from './fixtures/generateOracleCase';
import { runOracleCase } from './fixtures/runOracleCase';

/** The first seed whose form is `if: { required: ['t'] }` with a `then` that turns off `t`'s `omitEmpty`. */
const OMIT_EMPTY_CYCLE_SEED = 66;

describe('gate binding oracle', () => {

  it('generates the omitEmpty cycle form, and reads it as a fresh load', () => {
    const oracleCase = generateOracleCase(OMIT_EMPTY_CYCLE_SEED);
    expect(oracleCase).toMatchObject({
      gate: 'if-required',
      position: 'root',
      declaration: 'omit-empty',
      read: 'presence',
      isCyclic: true,
    });
    expect(runOracleCase(oracleCase)).toEqual({ mismatches: [], thrown: [] });
  });

  it('keeps an omitEmpty option two levels below a gate that reads its effect, where a fresh load starts without it', () => {
    const result = runOracleCase({
      schema: {
        type: 'object',
        properties: {
          o: {
            type: 'object',
            properties: {
              p: { type: 'object', properties: { x: { type: 'string' } } },
            },
          },
        },
        if: { required: ['o'] },
        then: {
          properties: {
            o: { properties: { p: { options: { omitEmpty: false } } } },
          },
        },
      },
      load: { o: { p: { x: 'a' } } },
      steps: [{ kind: 'set', path: '/o/p/x', value: undefined }],
    });
    expect(result.mismatches.map(({ step }) => step)).toEqual([0]);
  });

  it('publishes a retained empty item when it moves before a non-empty item', () => {
    const result = runOracleCase({
      schema: {
        type: 'object',
        properties: {
          t: { type: 'string' },
          arr: { type: 'array', items: { type: 'string' } },
        },
        if: { required: ['t'] },
        then: {
          properties: { arr: { options: { omitTrailingEmpty: true } } },
        },
      },
      load: { t: 'selected', arr: ['a', ''] },
      steps: [{ kind: 'swap', path: '/arr' }],
    });
    expect(result).toEqual({ mismatches: [], thrown: [] });
  });
});
