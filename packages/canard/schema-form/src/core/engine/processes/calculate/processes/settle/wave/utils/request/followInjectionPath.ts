import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { readInjectionStep } from './followInjectionPath/readInjectionStep';
import type { InputField } from './readInjectionInput/readInjectionInputKeys';

/** A validated address and the declaration that recognizes its returned value. */
export type InjectionTarget = {
  readonly path: ReactionPath;
  readonly field: InputField;
};

/**
 * Follow a normalized address through the declared layout of the current container routes.
 * @param state - The form the wave read during validation, or the working sources during application.
 * @param names - Root-relative decoded names.
 * @param alternate - The typed route already validated in the frozen layout, when installing.
 * @returns The routed address, including a future declared place, or absence if no route declares the step.
 */
export function followInjectionPath(
  state: State,
  names: readonly string[],
  alternate?: ReactionPath,
): InjectionTarget | undefined {
  const path: (string | number)[] = [];
  let field: InputField = [state.graph, 0];
  let occurrence: number | undefined = 0;
  for (const [index, name] of names.entries()) {
    const [template, local] = field;
    const kind: number =
      occurrence === undefined ? template.kind[local] : state.kind[occurrence];
    const fallback = alternate?.[index];
    const step: ReturnType<typeof readInjectionStep> =
      readInjectionStep(field, kind, name) ??
      (fallback === undefined
        ? undefined
        : readInjectionStep(
            field,
            typeof fallback === 'number' ? ARRAY : OBJECT,
            name,
          ));
    if (!step) return undefined;
    const [coordinate, next] = step;
    if (occurrence !== undefined) {
      if (typeof coordinate === 'number')
        occurrence = state.items[occurrence]?.[coordinate];
      else {
        const child =
          state.template[occurrence].childByKey[state.local[occurrence]]?.get(
            coordinate,
          )?.[0];
        occurrence =
          child === undefined
            ? undefined
            : state.instanceMap[occurrence][child];
      }
    }
    path.push(coordinate);
    field = next;
  }
  return { path, field };
}
