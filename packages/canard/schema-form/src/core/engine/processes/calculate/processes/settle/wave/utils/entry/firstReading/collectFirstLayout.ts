import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../structures/graph/utils/isField';
import type { ReadDecision } from '../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { collectOffered } from './collectOffered';
import { hasSameLayout } from './hasSameLayout';
import { isOpened } from './isOpened';
import { isUnconditional } from './isUnconditional';
import type { FirstLayout } from './listFirstLayout';
import { readFormerLayout } from './readFormerLayout';

/** Read the conditions around a row. A fragment counts where the object that holds it stood in the form. */
const readAround =
  (state: State): ReadDecision =>
  (gate) => {
    const host = state.template[gate].boundGates?.get(state.local[gate])?.host;
    return host === undefined ||
      findLiveTwin(state, state.instanceMap[gate][host]) >= 0
      ? state.solved[gate]
      : undefined;
  };

/**
 * List what an input shows below a row or an object before any condition is decided again. An address that had a field
 * keeps the declarations selected there. Any other address the input supplies a value to, or a moved row brings a field
 * to, meets the declarations its parent offers without a condition.
 * @param state - The state after the input was installed; read only.
 * @param root - A row, a recursive region opened in one, or a live object that received a record where none was.
 * @param occupant - What stood at the address of the root before the input, undefined where nothing did.
 * @param layout - Gains what shows; nothing when the row shows the same already.
 * @param decide - Reads the conditions around the root.
 * @param given - The value the input supplies to the root, where the state holds it for no field yet.
 */
export function collectFirstLayout(
  state: State,
  root: number,
  occupant: number | undefined,
  layout: FirstLayout,
  decide: ReadDecision = readAround(state),
  given?: { readonly value: unknown },
): void {
  const template = state.template[root];
  // No declaration offers the position, so what stands there stays a value of its list.
  if (template.isUndeclared) return;
  const map = state.instanceMap[root];
  const isSameTemplate =
    occupant !== undefined && state.template[occupant] === template;
  if (isSameTemplate && occupant !== root && hasSameLayout(state, root, occupant))
    return;
  const { parked } = state.work;
  const findFormer = (local: number): number | undefined => {
    if (isSameTemplate) return state.instanceMap[occupant][local];
    return map[local] === root ? occupant : undefined;
  };
  const wasShown = (local: number): boolean => {
    const former = findFormer(local);
    return former !== undefined && readFormerLayout(state, former) === true;
  };
  const hadField = (local: number): boolean =>
    (state.selectionAt[map[local]]?.twins ?? [local]).some(wasShown);
  const decideHere: ReadDecision = (gate) => {
    if (state.instanceMap[gate] !== map) return decide(gate);
    const local = state.local[gate];
    const host = template.boundGates?.get(local)?.host;
    const former = findFormer(local);
    return former === undefined || (host !== undefined && !hadField(host))
      ? undefined
      : readFormerLayout(state, former);
  };
  const visit = (local: number, inherited: typeof given): void => {
    const id = map[local];
    const plan = state.selectionAt[id];
    if (!isField(state.kind[id]) || (plan && plan.twins[0] !== local)) return;
    const held = parked.get(state.slot[id]) ?? inherited;
    const brought = held ? held.value : state.stored[state.slot[id]];
    if (state.instanceMap[id] !== map)
      return collectFirstLayout(state, id, findFormer(local), layout, decideHere, held);
    const stood = hadField(local);
    if (plan && plan.occurrence >= 0) {
      const { key, applied } = collectOffered(state, id, plan, decideHere);
      layout.shown.set(
        map[plan.occurrence],
        stood && isSameTemplate
          ? readFormerLayout(state, findFormer(plan.occurrence)!)
          : plan.resolve(key, applied),
      );
    }
    const isReached = brought !== undefined || findLiveTwin(state, id) >= 0;
    const twins = plan?.twins ?? [local];
    for (const twin of twins)
      layout.shown.set(
        map[twin],
        stood
          ? wasShown(twin)
          : isReached &&
              isOpened(state, state.parent[map[twin]], layout.shown) &&
              isUnconditional(state, map[twin], decideHere),
      );
    if (held && !stood) layout.given.set(state.slot[id], brought);
    for (const twin of twins) visitBelow(twin, held);
  };
  const visitBelow = (local: number, held: typeof given): void => {
    const id = map[local];
    if (state.kind[id] === ARRAY) {
      const former = findFormer(local);
      const rows = former === undefined ? undefined : state.items[former];
      state.items[id]!.forEach((item, index) =>
        collectFirstLayout(state, item, rows?.[index], layout, decideHere),
      );
    }
    if (state.kind[id] !== OBJECT) return;
    const isWhole = held && !parked.get(state.slot[id])?.isPartial;
    for (const child of template.children[local])
      visit(
        child,
        isWhole
          ? {
              value: isPlainObject(held.value)
                ? getOwnProperty(held.value, template.key[child])
                : undefined,
            }
          : undefined,
      );
  };
  visit(state.selectionAt[root]?.twins[0] ?? state.local[root], given);
}
