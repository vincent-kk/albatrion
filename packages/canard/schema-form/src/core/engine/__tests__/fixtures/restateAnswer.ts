import { isArray } from '@winglet/common-utils/filter';

import type { ModelAnswer } from './modelAnswers';

type Controls = Record<string, unknown>;

/** Change the controls of every declaration of a schema. Keys and members keep their order. */
const mapControls = (schema: unknown, change: (controls: Controls) => Controls): unknown => {
  if (isArray(schema)) return schema.map((member) => mapControls(member, change));
  if (schema === null || typeof schema !== 'object') return schema;
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [
      key,
      key === 'controls' && value !== null && typeof value === 'object' && !isArray(value)
        ? mapControls(change(value as Controls), change)
        : mapControls(value, change),
    ]),
  );
};

/**
 * Find an address that holds the same value after every input, so a rule that reads it too has no other reason to run: a number of the
 * form that no input changes, else one that the form does not have.
 */
const findStillAddress = ({ schema, reads }: ModelAnswer): string => {
  const { properties = {} } = schema as { properties?: Record<string, any> };
  const still = Object.entries(properties).find(
    ([name, field]) =>
      field?.type === 'number' &&
      !field.controls &&
      /^[A-Za-z]\w*$/.test(name) &&
      new Set(reads.map(({ own }) => JSON.stringify(own['/' + name]))).size === 1,
  );
  return '/' + (still?.[0] ?? 'nothing');
};

/** The ways to say the rules of a form otherwise. Each keeps what the model answered for the form. */
export const RESTATEMENTS: Record<string, (answer: ModelAnswer) => ModelAnswer | undefined> = {
  /** The tag has another name than `kind`. */
  'the tag has another name': (answer) => {
    const text = JSON.stringify(answer);
    if (!text.includes('"discriminator":"kind"') || text.includes('species')) return undefined;
    const renamed = text.replace(/"kind"/g, '"species"').replace(/\/kind(?!\w)/g, '/species');
    return { ...JSON.parse(renamed), name: answer.name };
  },
  /** A formula chooses between two equal results by a value that never changes. */
  'a formula reads two places': (answer) =>
    restateControl(answer, 'derived', (formula, still) => `(${still} === 1 ? (${formula}) : (${formula}))`),
  /** A condition has a part that is always true. */
  'a condition reads two places': (answer) =>
    // The conditions of these forms become an `if`, which has no such part.
    String(answer.name).startsWith('if-reading/')
      ? undefined
      : restateControl(answer, 'active', (condition, still) => `(${condition}) && (${still} === 1 || ${still} !== 1)`),
  /** A formula watches a value that never changes. A field of a virtual group cannot watch. */
  'a formula watches another place': (answer) =>
    JSON.stringify(answer.schema).includes('"fields"')
      ? undefined
      : restateControl(answer, 'watch', (_formula, still) => [still]),
};

/** Restate one control beside every formula or condition of a form without handlers, which can change any value as an input settles. */
function restateControl(
  answer: ModelAnswer,
  key: 'derived' | 'active' | 'watch',
  state: (rule: string, still: string) => unknown,
): ModelAnswer | undefined {
  if (answer.inject) return undefined;
  const still = findStillAddress(answer);
  const source = key === 'watch' ? 'derived' : key;
  let count = 0;
  const schema = mapControls(answer.schema, (controls) => {
    const rule = controls[source];
    if (typeof rule !== 'string' || !rule.trim()) return controls;
    count++;
    return { ...controls, [key]: state(rule, still) };
  }) as ModelAnswer['schema'];
  return count ? { ...answer, schema, engineSchema: undefined } : undefined;
}
