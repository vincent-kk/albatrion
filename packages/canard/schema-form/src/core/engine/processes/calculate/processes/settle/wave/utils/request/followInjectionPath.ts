import {
  ARRAY,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { readInjectionStep } from './followInjectionPath/readInjectionStep';
import type { InputField } from './readInjectionInput/readInjectionInputKeys';

/** A validated address: the part that fields take, and the names below its last field, which lie in that field's value. */
export type InjectionTarget = {
  readonly path: ReactionPath;
  readonly below: readonly string[];
  /** The declaration of the written value, absent below a field. */
  readonly field: InputField | undefined;
};

/**
 * Follow a normalized address through the declared layout of the current container routes, as far as it gives fields.
 * A field that takes an object and a list gives the steps of both, except that a decimal name is a key where an object
 * stands. An address of several types gives those of the type that shows. While none does, its first declaration leads on, but
 * the names stay names, so that the order of the declarations does not tell a position from a key.
 * @param state - The form the wave read during validation, or the working sources during application.
 * @param names - Root-relative decoded names.
 * @returns The routed address, including a future declared place, or absence below a virtual group, which holds no value.
 */
export function followInjectionPath(
  state: State,
  names: readonly string[],
): InjectionTarget | undefined {
  const path: (string | number)[] = [];
  let field: InputField = [state.graph, 0];
  let occurrence: number | undefined = 0;
  let isOpen = false;
  for (const [index, name] of names.entries()) {
    const [template, local] = field;
    const kind: number =
      occurrence === undefined ? template.kind[local] : state.kind[occurrence];
    const step: ReturnType<typeof readInjectionStep> =
      readInjectionStep(field, kind, name) ??
      readInjectionStep(field, readOtherKind(state, kind, occurrence), name);
    if (!step)
      return kind === VIRTUAL
        ? undefined
        : { path, below: names.slice(index), field: undefined };
    const [coordinate, next]: NonNullable<typeof step> = step;
    if (occurrence !== undefined) {
      if (typeof coordinate === 'number')
        occurrence = state.items[occurrence]?.[coordinate];
      else {
        const child =
          state.contentTemplate[occurrence].childByKey[
            state.contentLocal[occurrence]
          ]?.get(coordinate)?.[0];
        occurrence =
          child === undefined ? undefined : state.contentMap[occurrence][child];
      }
    }
    path.push(isOpen ? name : coordinate);
    const live: number =
      occurrence === undefined ? -1 : findLiveTwin(state, occurrence);
    const types = next[0].selections?.get(next[1])?.twins.length ?? 1;
    isOpen ||= live < 0 && types > 1;
    if (live >= 0) occurrence = live;
    field = live < 0 ? next : [state.template[live], state.local[live]];
  }
  return { path, below: [], field };
}
/** Name the kind that gives a step when the shown one does not. An object that stands there is never read as a list. */
function readOtherKind(
  state: State,
  kind: number,
  occurrence: number | undefined,
): number {
  if (kind !== OBJECT) return OBJECT;
  const source =
    occurrence === undefined ? undefined : state.stored[state.slot[occurrence]];
  return matchesContainerKind(OBJECT, source) ? OBJECT : ARRAY;
}
