import type { FormScenario } from '../types';

/** One input selects the type of a field and shows an array, which takes its default. */
export const sourceBStructureScenario = {
  name: 'array.source-b-structure',
  description: 'TEST-018 NODE-051 WRITE-099: A type selection and an array that appears with its default settle in one input.',
  schema: { type: 'object', properties: {
    flag: { type: 'boolean' },
    a: { type: ['string', 'boolean'] },
    items: { type: 'array', default: ['filled'], controls: { active: '../flag' },
      items: { type: 'string' } },
  }, allOf: [
    { controls: { active: './flag === true' }, properties: { a: { type: 'string' } } },
  ] },
  initialValue: { flag: false, a: 'ready' },
  steps: [
    { action: 'setValue', path: '', value: { flag: true, a: 0 }, expect: {
      diagnostics: { status: 'stable' },
      shape: { '/items/0': 'present' },
      values: { '/items': ['filled'] }, extras: { '/items': undefined },
      outputValue: { flag: true, a: '0', items: ['filled'] },
    } },
  ],
} satisfies FormScenario;

/** An input that does not settle is discarded, so the array stays hidden. */
export const indirectSourceBStructureScenario = {
  name: 'array.source-b-indirect-feedback',
  schema: {
    ...sourceBStructureScenario.schema,
    properties: {
      ...sourceBStructureScenario.schema.properties,
      copy: { type: ['string', 'boolean'], controls: { derived: '../a' } },
    },
    allOf: [
      { controls: { active: './copy === "0"' }, properties: { a: { type: 'boolean' } } },
      { controls: { active: './copy !== "0"' }, properties: { a: { type: 'string' } } },
    ],
  },
  initialValue: sourceBStructureScenario.initialValue,
  steps: [{ action: 'setValue', path: '', value: { flag: true, a: 0 }, expect: {
    shape: { '/items/0': 'absent' },
    values: { '/a': 'ready', '/copy': 'ready' },
    outputValue: { flag: false, a: 'ready', copy: 'ready' },
    diagnostics: { status: 'degraded', cause: 'budget' },
  } }],
} satisfies FormScenario;
