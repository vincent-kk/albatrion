import { comparePosition } from './comparePosition';
import { readAddress } from './readAddress';
import type { Derived, Expression, Facets, Field, Overlay } from './types';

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
      const yes = bind(field, gate.branches[0]);
      const no = bind(field, gate.branches[1]);
      const patches = [...yes, ...no];
      const reads = gate.condition.paths.map((path) =>
        readAddress(field.path, path),
      );
      const rawConditionInputs = new Map<number, Field>();
      for (const [index, path] of reads.entries()) {
        const target = patches.find(
          (patch) => patch.facets.types && patch.field.path === path,
        );
        if (target) rawConditionInputs.set(index, target.field);
      }
      for (const patch of patches)
        for (const path of patch.active?.paths ?? [])
          reads.push(readAddress(patch.field.path, path));
      for (const patch of patches)
        if (patch.facets.derived)
          result.push(derive(patch.field, patch.facets.derived));
      result.push({
        kind: 'gate',
        field,
        order: gate.order,
        condition: gate.condition,
        branches: [yes, no],
        reads,
        rawConditionInputs,
        changes: patches
          .filter(
            (patch) =>
              patch.active ||
              patch.facets.types ||
              patch.facets.nullable !== undefined ||
              patch.facets.omitEmpty !== undefined ||
              patch.facets.omitTrailingEmpty !== undefined ||
              patch.facets.derived ||
              !patch.field.template.isBase,
          )
          .map((patch) => patch.field),
      });
    }
  }
  return result.sort(
    (a, b) =>
      a.order - b.order || comparePosition(a.field.position, b.field.position),
  );
}

/**
 * Address a host selector's overlays within this one runtime host.
 * @param host - Gate occurrence.
 * @param overlays - Destinations by template identity.
 * @returns Patches with concrete fields when those slots exist.
 */
function bind(host: Field, overlays: Overlay[]): Patch[] {
  const result: Patch[] = [];
  for (const overlay of overlays) {
    const field = host.children.find(
      (child) => child.template === overlay.target,
    );
    if (field)
      result.push({ field, facets: overlay.facets, active: overlay.active });
  }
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
