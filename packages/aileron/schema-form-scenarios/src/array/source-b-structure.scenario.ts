import type { FormScenario } from '../types';

/** A direct selector settles and admits the array default. */
export const sourceBStructureScenario = {
  name: 'array.source-b-structure',
  description: 'TEST-018 NODE-051 WRITE-099: Direct type selection settles before the array is defaulted.',
  schema: { type: 'object', properties: {
    flag: { type: 'boolean' },
    a: { type: ['string', 'boolean'] },
    items: { type: 'array', default: ['filled'], controls: { active: '../flag' },
      items: { type: 'string' } },
  }, allOf: [
    { controls: { active: './a === "0"' }, properties: { a: { type: 'boolean' } } },
    { controls: { active: './a !== "0"' }, properties: { a: { type: 'string' } } },
  ] },
  initialValue: { flag: false, a: 'ready' },
  steps: [
    { action: 'setValue', path: '', value: { flag: true, a: 0 }, expect: {
      diagnostics: { status: 'stable' },
      shape: { '/items/0': 'present' },
      values: { '/items': ['filled'] }, extras: { '/items': undefined },
      outputValue: { flag: true, a: '0', items: ['filled'] },
    } },
    { action: 'batch', steps: [], expect: {
      diagnostics: { cause: 'budget' },
    } },
  ],
} satisfies FormScenario;

/** Budget exhaustion during the first Solve leaves the array default unapplied. */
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
    values: { '/items': [], '/a': false, '/copy': '0' },
    outputValue: { flag: true, a: false, copy: '0' },
    diagnostics: { status: 'degraded', cause: 'budget' },
  } }],
} satisfies FormScenario;
