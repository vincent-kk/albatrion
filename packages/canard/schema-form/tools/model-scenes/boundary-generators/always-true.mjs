/**
 * Print random forms of `always-true` of the boundary table, one JSON object a line, without the answers of the model:
 * `node always-true.mjs <count>`. Each is a form of `own-alternatives`, `alternative-types` or `open-alternatives` in which
 * four of ten `active` conditions became a literal `true`. That is no condition, so a branch that states it is as open as
 * one without controls. Forms with a handler or with a schema of their own for the engine are left out.
 *
 * The engine refuses a schema in which two declarations of one field always apply and state different types, as it does
 * without the literal. The table holds 83 such forms, which `boundaryAnswers.workload.test.ts` counts by their error.
 */
import { readFileSync } from 'node:fs';

import { createDice } from '../dice.mjs';

/** The origins to change, in the order that the walk over their forms depends on. */
const FAMILIES = ['open-alternatives', 'alternative-types', 'own-alternatives'];
const count = Number(process.argv[2]);
const forms = FAMILIES.flatMap((family) =>
  readFileSync(new URL(`../boundary-answers/${family}.jsonl`, import.meta.url), 'utf8').trimEnd().split('\n'),
)
  .map((line) => JSON.parse(line))
  .filter((form) => !form.inject && !form.engineSchema);

/** Replace conditions below a schema. */
function open(value, chance, key) {
  if (Array.isArray(value)) return value.map((item) => open(item, chance));
  if (value === null || typeof value !== 'object') return value;
  if (key === 'controls') return typeof value.active === 'string' && chance(0.4) ? { ...value, active: true } : value;
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, open(item, chance, name)]));
}

for (let index = 0, printed = 0; printed < count && index < forms.length; index++) {
  // A step that shares no factor with the length visits every form once.
  const { name, schema, initial, steps, context } = forms[(index * 7919) % forms.length];
  const { chance } = createDice(index * 3571 + 23);
  const opened = open(schema, chance);
  if (JSON.stringify(opened) === JSON.stringify(schema)) continue;
  printed++;
  console.log(JSON.stringify({ name: `always-true/${name}`, schema: opened, initial, steps, ...(context && { context }) }));
}
