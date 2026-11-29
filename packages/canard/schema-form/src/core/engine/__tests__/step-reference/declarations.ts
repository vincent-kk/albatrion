import { comparePosition } from './comparePosition';
import {
  REPEATED_ITEM,
  type TargetOverlay,
  isTargetOverlay,
} from './compileSchema/targetOverlay';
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
      result.push({
        kind: 'gate',
        field,
        order: template.active.order,
        condition: template.active.expression,
        branches: [
          [{ field, facets: {}, isLive: true }],
          [{ field, facets: {}, isLive: false }],
        ],
        reads: template.active.expression.paths.map((path) =>
          readAddress(field.path, path),
        ),
        rawConditionInputs: new Map(),
        changes: [field],
      });
    }
    if (template.base.derived)
      result.push(derive(field, template.base.derived));
    for (const gate of template.gates) {
      const overlay = gate.branches[0][0];
      if (!overlay || !isTargetOverlay(overlay)) continue;
      for (const patch of bind(field, overlay))
        result.push(
          ...targetDeclarations(
            gate.order,
            gate.condition,
            patch,
            overlay.ownerClimb,
          ),
        );
    }
  }
  return result.sort(
    (a, b) =>
      a.order - b.order || comparePosition(a.field.position, b.field.position),
  );
}

/**
 * Address the target relative to one runtime parent.
 * @param host - Occurrence that supplies the named edge.
 * @param overlay - Authored contribution bound to that edge.
 * @returns Patches for existing occurrences on that edge.
 */
function bind(host: Field, overlay: TargetOverlay): Patch[] {
  const { target, targetName, facets, admitsField } = overlay;
  const fields =
    targetName === null
      ? [host]
      : host.children.filter(
          (child) =>
            child.template === target &&
            (targetName === REPEATED_ITEM || child.name === targetName),
        );
  return fields.map((field) => ({ field, facets, admitsField }));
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
  if (facets.types)
    for (const [index, path] of reads.entries())
      if (path === field.path) rawConditionInputs.set(index, field);
  const changes =
    facets.types ||
    facets.nullable !== undefined ||
    facets.omitEmpty !== undefined ||
    facets.omitTrailingEmpty !== undefined ||
    facets.derived ||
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
      changes,
    },
  ];
  if (facets.derived) result.push(derive(field, facets.derived));
  return result;
}

/**
 * Address one potentially selected formula on a concrete occurrence.
 * @param field - Runtime field to compute.
 * @param derived - Formula from the base or a gate.
 * @returns Declaration with absolute input addresses.
 */
function derive(field: Field, derived: Derived): Declaration {
  return {
    kind: 'derived',
    field,
    order: derived.order,
    derived,
    changes: [field],
    reads: derived.expression.paths.map((path) =>
      readAddress(field.path, path),
    ),
  };
}
