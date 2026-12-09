import { isTargetOverlay } from '../compileSchema/targetOverlay';
import { readAddress } from '../readAddress';
import type { Expression, Field, FlagControl } from '../types';

/** A flag control declared for one field. */
export interface FlagTarget {
  /** Field whose flags the result joins while the field is live and selects the control. */
  field: Field;
  /** The compiled control that the field's selection names. */
  control: FlagControl;
}

/** One flag expression at its host: a sink of the relation, read by no declaration. */
export interface FlagDeclaration {
  /** Discriminant for a presentation flag expression. */
  kind: 'flag';
  /** Order in the template text. */
  order: number;
  /** Host the expression is resolved from: the field, or the owner declaring it for children. */
  field: Field;
  /** Authored location shared by every field the expression is declared for. */
  schemaPath: string;
  /** The expression evaluated at the host. */
  expression: Expression;
  /** Fields the expression is declared for. */
  targets: FlagTarget[];
  /** Input addresses resolved from the host. */
  reads: string[];
  /** Always empty: a flag changes no output, so no declaration reads it. */
  changes: Field[];
}

/**
 * Bind every flag expression of a layout to its host, one equation per host and schema path.
 * @param fields - Known field occurrences, live or inactive.
 * @returns Flag equations in layout order; the caller sorts them with the other declarations.
 */
export function bindFlags(fields: readonly Field[]): FlagDeclaration[] {
  const byHost = new Map<string, FlagDeclaration>();
  for (const field of fields) {
    const { template } = field;
    const controls = [...(template.base.flags ?? [])];
    for (const gate of template.gates) {
      const overlay = gate.branches[0][0];
      if (overlay?.target === template && isTargetOverlay(overlay))
        controls.push(...(overlay.facets.flags ?? []));
    }
    for (const control of controls) {
      if (!('expression' in control)) continue;
      let host = field;
      for (let step = 0; step < control.hostClimb && host.parent; step++)
        host = host.parent;
      const key = host.slot.id + '\0' + control.schemaPath;
      const bound = byHost.get(key);
      if (bound) {
        bound.targets.push({ field, control });
        continue;
      }
      const { expression, order, schemaPath } = control;
      byHost.set(key, {
        kind: 'flag',
        order,
        field: host,
        schemaPath,
        expression,
        targets: [{ field, control }],
        reads: expression.paths.map((path) => readAddress(host.path, path)),
        changes: [],
      });
    }
  }
  return [...byHost.values()];
}
