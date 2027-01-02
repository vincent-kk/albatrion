import { hasOwnProperty } from '@winglet/common-utils/lib';

import { canChangeTypes } from './canChangeTypes';
import { comparePosition } from './comparePosition';
import { isTargetOverlay } from './compileSchema/targetOverlay';
import { bindDerived } from './declarations/bindDerived';
import { virtualMemberPatches } from './declarations/virtualMemberPatches';
import { readAddress } from './readAddress';
import type { Derived, Expression, Facets, Field } from './types';

/** One runtime contribution made by a gate. */
export interface Patch {
  /** Affected field instance. */
  field: Field;
  /** Facets selected by the gate if this branch applies. */
  facets: Facets;
  /** Constraint on the selected field's participation. */
  active?: Expression;
  /** Admission result forced by a direct active declaration. */
  isLive?: boolean;
  /** Indicates whether selecting this contribution may admit a new field. */
  admitsField?: boolean;
}

/** Runtime declaration evaluated against a Solve projection. */
export type Declaration =
  | {
      /** Discriminant for a gate. */
      kind: 'gate';
      /** Order in the template text. */
      order: number;
      /** Gate host and origin of its condition's relative pointers. */
      field: Field;
      /** Host selector or a field's direct admission predicate. */
      condition: Expression;
      /** Contributions of the true and false branches. */
      branches: readonly [Patch[], Patch[]];
      /** Input addresses used by this declaration. */
      reads: string[];
      /** Condition input ordinals that read the live pre-interpretation value. */
      rawConditionInputs: ReadonlyMap<number, Field>;
      /** Raw inputs that recursively read eligible stored data. */
      storedConditionInputs?: readonly number[];
      /** Fields whose output this declaration may change. */
      changes: Field[];
    }
  | {
      /** Discriminant for a derived declaration. */
      kind: 'derived';
      /** Order in the template text. */
      order: number;
      /** Field owning the derived value. */
      field: Field;
      /** Source field or virtual sibling hosting the authored formula. */
      host: Field;
      /** Potentially selected formula. */
      derived: Derived;
      /** Output dependencies used by this declaration. */
      reads: string[];
      /** Calculated field's output can change. */
      changes: Field[];
    };

/**
 * Expand authored templates into declarations for the current source layout.
 * @param fields - Known field occurrences, live or inactive.
 * @returns Declarations by canonical document and array order.
 */
export function declarations(fields: Field[]): Declaration[] {
  const result: Declaration[] = [];
  for (const field of fields) {
    const { template } = field;
    if (template.active) {
      const members = virtualMemberPatches(field);
      result.push({
        kind: 'gate',
        field,
        order: template.active.order,
        condition: template.active.expression,
        branches: [
          [{ field, facets: {}, isLive: true }, ...members],
          [{ field, facets: {}, isLive: false }],
        ],
        reads: template.active.expression.paths.map((path) =>
          readAddress(field.path, path),
        ),
        rawConditionInputs: new Map(),
        changes: [
          field,
          ...members
            .filter(({ facets }) => hasOwnProperty(facets, 'derived'))
            .map(({ field }) => field),
        ],
      });
    }
    if (template.base.derived)
      result.push(bindDerived(field, template.base.derived));
    for (const { derived } of template.virtualMemberFacets?.values() ?? [])
      if (derived) result.push(bindDerived(field, derived));
    for (const gate of template.gates) {
      const overlay = gate.branches[0][0];
      if (!overlay || overlay.target !== template || !isTargetOverlay(overlay))
        continue;
      const { facets, admitsField, ownerClimb } = overlay;
      result.push(
        ...targetDeclarations(
          gate.order,
          gate.condition,
          { field, facets, admitsField },
          ownerClimb,
        ),
      );
    }
  }
  return result.sort(
    (left, right) =>
      left.order - right.order || comparePosition(left.field.position, right.field.position),
  );
}

/**
 * Bind one target's conjunction and optional formula to a concrete occurrence.
 * @param order - Rank of the authored contribution.
 * @param condition - The conjunction reading paths relative to its target.
 * @param patch - Settings selected when that conjunction holds.
 * @param ownerClimb - Steps from the target to the first condition's host.
 * @returns Gate and any selected formula it can attach.
 */
function targetDeclarations(
  order: number,
  condition: Expression,
  patch: Patch,
  ownerClimb: number,
): Declaration[] {
  const { field, facets } = patch;
  let owner = field;
  for (let step = 0; step < ownerClimb && owner.parent; step++)
    owner = owner.parent;
  const reads = condition.paths.map((path) => readAddress(field.path, path));
  const rawConditionInputs = new Map<number, Field>();
  const changesType = canChangeTypes(field, facets);
  if (changesType)
    for (const [index, path] of reads.entries())
      if (path === field.path) rawConditionInputs.set(index, field);
  const changes =
    changesType ||
    facets.nullable !== undefined ||
    hasOwnProperty(facets, 'omitEmpty') ||
    hasOwnProperty(facets, 'omitTrailingEmpty') ||
    hasOwnProperty(facets, 'derived') ||
    facets.strategyStatement !== undefined ||
    (patch.admitsField && !field.template.isBase)
      ? [field]
      : [];
  const result: Declaration[] = [
    {
      kind: 'gate',
      field: owner,
      order,
      condition,
      branches: [[patch], []],
      reads,
      rawConditionInputs,
      storedConditionInputs: condition.wholeHostInputs?.filter((index) =>
        rawConditionInputs.has(index),
      ),
      changes,
    },
  ];
  if (facets.derived) result.push(bindDerived(field, facets.derived));
  return result;
}
