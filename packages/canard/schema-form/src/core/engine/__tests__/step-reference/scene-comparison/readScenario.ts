import type {
  FormScenario,
  ScenarioExpectation,
} from '@aileron/schema-form-scenarios';

import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { isRecord } from '../isRecord';
import { same } from '../same';
import { step } from '../step';
import type { Result, Switches } from '../types';
import { applyScenarioStep } from './applyScenarioStep';

/** Comparison of one observable field in a shared scenario step. */
interface ScenarioReading {
  /** Step index in the authored operation stream. */
  index: number;
  /** Expected channel and, for path-addressed channels, its address. */
  probe: string;
  /** Authored expectation. */
  expected: unknown;
  /** Reference observation when the channel is supported. */
  reference?: unknown;
  /** Result of comparing the observation with the authored expectation. */
  classification: 'same' | 'differs' | 'outside';
  /** Unsupported operation or observation. */
  outside?: string;
}

/**
 * Compare the settlement observations of a shared data scenario.
 * @param scenario - Authored schema, initial data, actions and observations.
 * @param switches - Model interpretation options.
 * @returns One comparison per authored observation, including out-of-model channels.
 */
export function readScenario(
  scenario: FormScenario,
  switches: Switches = {},
): ScenarioReading[] {
  let previous: Result | undefined;
  let outside: string | undefined;
  const readings: ScenarioReading[] = [];
  const { schema } = scenario;
  try {
    if (!isRecord(schema)) throw new OutsideReferenceError('schema');
    previous = step(
      schema,
      undefined,
      { kind: 'load', value: scenario.initialValue },
      switches,
    );
  } catch (error) {
    if (!(error instanceof OutsideReferenceError)) throw error;
    outside = error.keyword;
  }
  for (const [index, action] of scenario.steps.entries()) {
    const before = previous;
    if (previous && isRecord(schema)) {
      try {
        previous = applyScenarioStep(
          schema,
          previous,
          action,
          scenario.initialValue,
          switches,
        );
      } catch (error) {
        if (!(error instanceof OutsideReferenceError)) throw error;
        outside = error.keyword;
        previous = undefined;
      }
    }
    if (!action.expect) continue;
    for (const [probe, expected] of entries(action.expect)) {
      const base = { index, probe, expected };
      if (!previous || !before) {
        readings.push({ ...base, classification: 'outside', outside });
        continue;
      }
      const separator = probe.indexOf(' ');
      const kind = separator < 0 ? probe : probe.slice(0, separator);
      const node = previous.readings.get(probe.slice(separator + 1));
      let reference: unknown;
      switch (kind) {
        case 'shape':
          reference = node?.isLive ? 'present' : 'absent';
          break;
        case 'values':
          reference = node?.isLive ? node.value : ABSENT;
          break;
        case 'outputValue':
          reference = previous.readings.get('')?.output;
          break;
        case 'identity': {
          const prior =
            typeof expected === 'string'
              ? before.readings.get(expected)
              : undefined;
          reference =
            node?.isLive && prior?.isLive && node.instance === prior.instance
              ? expected
              : ABSENT;
          break;
        }
        case 'diagnostics.status':
          if (action.action === 'batch') {
            readings.push({
              ...base,
              classification: 'outside',
              outside: 'batch diagnostics transport',
            });
            continue;
          }
          reference =
            previous.error || previous.failures?.length ? 'degraded' : 'stable';
          break;
        default:
          readings.push({ ...base, classification: 'outside', outside: kind });
          continue;
      }
      readings.push({
        ...base,
        reference,
        classification: same(expected, reference) ? 'same' : 'differs',
      });
    }
  }
  return readings;
}

/**
 * Expand grouped expectations so supported and external observations each have a row.
 * @param expectation - Fields actually asserted by the scenario consumer.
 * @returns Stable observation labels paired with the authored expected values.
 */
function entries(expectation: ScenarioExpectation): [string, unknown][] {
  return Object.entries(expectation).flatMap(
    ([kind, value]: [string, unknown]): [string, unknown][] => {
      switch (kind) {
        case 'diagnostics':
        case 'defaultValues':
        case 'errors':
        case 'extras':
        case 'identity':
        case 'schemaTypes':
        case 'shape':
        case 'values':
          return Object.entries(isRecord(value) ? value : {}).map(
            ([key, entry]) => [
              kind + (kind === 'diagnostics' ? '.' : ' ') + key,
              entry,
            ],
          );
        case 'states':
          return Object.entries(isRecord(value) ? value : {}).flatMap(
            ([path, state]) =>
              Object.entries(isRecord(state) ? state : {}).map(
                ([key, entry]): [string, unknown] => [
                  'states.' + key + ' ' + path,
                  entry,
                ],
              ),
          );
        default:
          return [[kind, value]];
      }
    },
  );
}
