import { createDice } from './dice.mjs';
import { createRecursiveForm } from './recursive-forms.mjs';

/**
 * The forms of `createRecursiveForm` with conditions in the declaration that contains itself: on a field `h`, on a fragment
 * that declares `u`, and in some on `next`, the field that holds the next level.
 * @param {number} seed
 */
export function createGatedRecursionForm(seed) {
  const { chance, pick } = createDice(seed * 7919 + 5);
  const form = createRecursiveForm(seed);
  const { node } = form.schema.$defs;
  const { properties } = node;
  const number = { type: 'number' };
  const when = (conditions) => ({ controls: { active: pick(conditions) } });

  const hasField = chance(0.7);
  if (hasField)
    properties.h = {
      ...number,
      ...(chance(0.4) && { default: pick([1, 3]) }),
      ...when(['../v === 1', '../v !== 1', '/memo === 1', '/memo !== 1']),
    };
  if (chance(0.6) || !hasField)
    node.allOf = [
      {
        ...when(['./v === 1', './v !== 1', '/memo === 1']),
        properties: { u: { ...number, ...(chance(0.4) && { default: 7 }) } },
      },
    ];
  if (hasField && chance(0.35)) Object.assign(properties.next, when(['../h === 1', '../h !== 1', '../v !== 2']));

  /** Give values to the conditional fields at every level of a value and make more of them apply. */
  const fill = (value) => {
    if (Array.isArray(value)) return value.forEach(fill);
    if (!value || typeof value !== 'object') return;
    if ('v' in value || 'next' in value) {
      if (chance(0.5)) value.h = pick([1, 2]);
      if (chance(0.4)) value.u = pick([1, 2]);
      if ('v' in value && chance(0.5)) value.v = 1;
    }
    Object.values(value).forEach(fill);
  };
  fill(form.initial);
  form.steps.forEach(fill);
  form.steps = form.steps.map((step) => (step.set?.[0] === 'memo' && chance(0.6) ? { set: ['memo', 1] } : step));
  return form;
}
