import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { STATE_CONTROL_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { appendSegment, resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type { BoundFlag } from '../../types/boundFlag';
import type { BoundGate } from '../../types/boundGate';
import type { Equation } from '../../types/equation';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { bindDeclarationGates } from '../selection/bindDeclarationGates';
import { readFlagKey } from './readFlagKey';

/** A flag binding while its targets and selecting conditions are gathered. */
interface FlagDraft {
  readonly rule: Omit<BoundFlag, 'prerequisites'>;
  readonly targets: Set<string>;
  readonly prerequisites: Map<string, BoundGate>;
}

/**
 * Bind every string presentation flag of a layout, one equation per host and authored control.
 * @param state - Compiled expression index and the layout's gate bindings
 * @param root - Provisional tree including latent candidates
 * @returns Flag equations in traversal order; a field that declares a flag is its target whether
 * or not it is live, since the evaluation asks which targets select the control
 */
export const collectFlags = (
  state: ProjectionState,
  root: ProjectedField,
): Extract<Equation, { kind: 'flag' }>[] => {
  const drafts = new Map<string, FlagDraft>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...(field.equationChildren ?? field.children));
    for (const declaration of field.declarations) {
      const { schema, scope } = declaration;
      if (scope !== 'node' || typeof schema !== 'object' || !isPlainObject(schema.controls))
        continue;
      for (const control of STATE_CONTROL_KEYS) {
        if (!hasOwnProperty(schema.controls, control) || typeof schema.controls[control] !== 'string')
          continue;
        const schemaPath = appendSegment(appendSegment(declaration.schemaPath, 'controls'), control);
        const expression = state.expressions.get(schemaPath);
        if (!expression) continue;
        const host = declaration.controlHost ?? field.pointer;
        const key = readFlagKey(schemaPath, host);
        let draft = drafts.get(key);
        if (!draft) {
          draft = {
            rule: {
              key,
              host,
              expression,
              reads: expression.dependencies.map((read) => resolvePointer(host, read)),
              declaration,
            },
            targets: new Set(),
            prerequisites: new Map(),
          };
          drafts.set(key, draft);
        }
        draft.targets.add(field.pointer);
        for (const gate of bindDeclarationGates(state, declaration, field.pointer))
          draft.prerequisites.set(gate.key, gate);
      }
    }
  }
  return [...drafts.values()].map(({ rule, targets, prerequisites }) => ({
    kind: 'flag',
    rule: { ...rule, prerequisites: [...prerequisites.values()] },
    targets,
  }));
};
