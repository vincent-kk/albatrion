import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BoundGate } from '../../../types/boundGate';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { bindDeclarationGates } from '../../selection/bindDeclarationGates';
import { canChangeRaw } from '../../selection/canChangeRaw';
import { compareDeclarations } from '../../selection/compareDeclarations';
import { hasTypeEffect } from '../../selection/hasTypeEffect';
import { hasValueFacet } from '../../selection/hasValueFacet';
import { readSelectedDefault } from '../../selection/readSelectedDefault';

import type { FieldGateTargets } from './fieldGateTargets';

/**
 * Bind the contributor rows of one public or latent declaration target.
 * @param state - Current projection and compiled expression index
 * @param field - One owner of declarations targeting its concrete address
 * @returns Gate contributions with local scope and target ordering
 */
export function collectFieldGateTargets(
  state: ProjectionState,
  field: ProjectedField,
): readonly FieldGateTargets[] {
  const gates = new Map<string, FieldGateTargets>();
  for (const declaration of field.declarations) {
    if (declaration.gates.length === 0) continue;
    const changesValue = hasValueFacet(declaration);
    const changesType = hasTypeEffect(declaration);
    const changesStrategy = declaration.strategyVote !== undefined;
    const changesDefault = readSelectedDefault([declaration]) !== undefined;
    const visited = new Map<BoundGate, boolean>();
    for (const gate of bindDeclarationGates(
      state,
      declaration,
      field.pointer,
    )) {
      const stack = [gate];
      const changesRaw = canChangeRaw(field, declaration, gate);
      for (const occurrence of stack) {
        const previous = visited.get(occurrence);
        if (previous === true || (previous === false && !changesRaw))
          continue;
        visited.set(occurrence, changesRaw);
        stack.push(...occurrence.prerequisites);
        let entry = gates.get(occurrence.key);
        if (!entry) {
          entry = {
            occurrence,
            enclosingScopes: [],
            targets: new Set(),
            rawTargets: new Set(),
            typeTargets: new Set(),
            readingTargets: new Set(),
            defaultTargets: new Set(),
          };
          gates.set(occurrence.key, entry);
        }
        if (previous === undefined) entry.enclosingScopes.push(occurrence);
        if (
          field.template.kind !== 'virtual' &&
          (declaration.role === 'declaration' ||
            changesValue ||
            changesStrategy ||
            changesDefault)
        ) {
          entry.targets.add(field.pointer);
          if (
            (field.pointer !== occurrence.host ||
              declaration.scope === 'node' ||
              changesValue ||
              changesStrategy ||
              changesDefault) &&
            (!entry.reportingDeclaration ||
              compareDeclarations(declaration, entry.reportingDeclaration) <
                0)
          )
            entry.reportingDeclaration = declaration;
          if (changesRaw) entry.rawTargets.add(field.pointer);
          if (changesType) entry.typeTargets.add(field.pointer);
          if (changesStrategy)
            (entry.strategyTargets ??= new Set()).add(field.pointer);
          if (changesRaw || changesValue || changesStrategy)
            entry.readingTargets.add(field.pointer);
          if (changesDefault) entry.defaultTargets.add(field.pointer);
        } else if (!declaration.isValidationOnly) entry.hasUnlistedProjectionTargets = true;
      }
    }
  }
  return gates.size ? [...gates.values()] : EMPTY_ARRAY;
}
