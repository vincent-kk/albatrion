import { parseArgs } from 'node:util';

import { hasOwnProperty } from '@winglet/common-utils/lib';

import { scenarios } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios';
import type { ArmInput, Selection } from './types';

/** Check a positive argument used as an operation count, size or whole millisecond threshold. */
function readPositiveInteger(value: string, name: string): number {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count <= 0)
    throw new Error(`Expected a positive integer for ${name}: ${value}`);
  return count;
}

/** Split a CLI name and its argument without discarding equals signs in a bundle path. */
function splitArgument(value: string): [string, string] {
  const separator = value.indexOf('=');
  return separator < 0
    ? [value, '']
    : [value.slice(0, separator), value.slice(separator + 1)];
}

/**
 * Validate command settings and produce a unique named arm and scenario roster.
 * @param args - User-supplied options after the script path
 * @returns A ratio, self-comparison or memory command
 */
export function parseCommand(args: string[]) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      arm: { type: 'string', multiple: true, default: [] },
      bundle: { type: 'string', default: 'dist/index.mjs' },
      scenario: { type: 'string', multiple: true, default: [] },
      size: { type: 'string', default: '256' },
      rounds: { type: 'string', default: '15' },
      'min-ms': { type: 'string', default: '200' },
      output: { type: 'string', default: 'benchmarks/.results/alternating.json' },
      small: { type: 'string', default: '256' },
      large: { type: 'string', default: '1024' },
      repeats: { type: 'string', default: '7' },
    },
  });
  const [mode = 'run'] = positionals;
  if (
    positionals.length > 1 ||
    (mode !== 'run' && mode !== 'check' && mode !== 'memory')
  )
    throw new Error('Expected one command: run, check, or memory');

  const inputs: ArmInput[] =
    mode === 'check'
      ? ['A', 'B'].map((name) => ({ name, path: values.bundle }))
      : values.arm.map((arm) => {
          const [name, path] = splitArgument(arm);
          if (!name || !path)
            throw new Error(`Expected --arm name=path: ${arm}`);
          return { name, path };
        });
  const armNames = new Set(inputs.map((input) => input.name));
  if (
    armNames.size !== inputs.length ||
    inputs.length < (mode === 'memory' ? 1 : 2)
  )
    throw new Error(
      'Supply unique arm names, at least two for a comparison and one for memory',
    );

  const output = values.output;
  if (mode === 'memory') {
    const small = readPositiveInteger(values.small, '--small');
    const large = readPositiveInteger(values.large, '--large');
    if (small >= large) throw new Error('--large must exceed --small');
    const repeats = readPositiveInteger(values.repeats, '--repeats');
    if (repeats < 7)
      throw new Error('Memory mode requires at least seven repeats');
    return {
      mode,
      inputs,
      output,
      small,
      large,
      repeats,
    } as const;
  }

  const size = readPositiveInteger(values.size, '--size');
  const selections: Selection[] = (
    values.scenario.length ? values.scenario : Object.keys(scenarios)
  ).map((entry) => {
    const [scenario, selectedSize] = splitArgument(entry);
    if (!hasOwnProperty(scenarios, scenario))
      throw new Error(`Unknown scenario: ${scenario}`);
    return {
      scenario: scenario as Selection['scenario'],
      size: selectedSize
        ? readPositiveInteger(selectedSize, '--scenario size')
        : size,
    };
  });
  if (
    new Set(selections.map((entry) => `${entry.scenario}=${entry.size}`))
      .size !== selections.length
  )
    throw new Error('Each scenario and size pair may only occur once');
  return {
    mode,
    inputs,
    output,
    selections,
    rounds: readPositiveInteger(values.rounds, '--rounds'),
    minMs: readPositiveInteger(values['min-ms'], '--min-ms'),
  } as const;
}
