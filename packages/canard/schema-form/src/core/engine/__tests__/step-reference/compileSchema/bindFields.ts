import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { compileExpression } from '../compileExpression';
import type { SchemaDeclaration } from './compiledTemplate';
import { controlGroup } from './controlGroup';
import { schemaRecord } from './schemaRecord';
import { validateChildControls } from './validateChildControls';

/**
 * Bind fields entries to matching children and carry any scoped admissions.
 * @param declaration - Owner of the field groups.
 * @param properties - Child contributions, including fragment-introduced fields.
 * @param depth - Depth of the owning object.
 */
export function bindFields(
  declaration: SchemaDeclaration,
  properties: Pick<ReadonlyMap<string, SchemaDeclaration[]>, 'get'>,
  depth: number,
): void {
  const controls = schemaRecord(declaration.schema.controls ?? {}, 'controls');
  if (controls.fields === undefined) return;
  if (declaration.fragment || !Array.isArray(controls.fields))
    throw new OutsideReferenceError('fields');
  for (const [index, item] of controls.fields.entries()) {
    const entry = schemaRecord(item, 'fields');
    const path = append(
      append(
        append(append(declaration.schemaPath, 'controls'), 'fields'),
        String(index),
      ),
      'controls',
    );
    const values = schemaRecord(entry.controls ?? {}, 'controls');
    validateChildControls(values);
    if (!Array.isArray(entry.targets))
      throw new OutsideReferenceError('targets');
    for (const name of entry.targets) {
      if (typeof name !== 'string') throw new OutsideReferenceError('targets');
      const inputs = properties.get(name);
      if (!inputs) throw new OutsideReferenceError('targets');
      if (hasOwnProperty(values, 'active'))
        for (const child of inputs) {
          if (child.controlGroup) continue;
          child.conditions = [
            ...child.conditions,
            {
              kind: 'active',
              schemaPath: append(path, 'active'),
              depth,
              expression: compileExpression(values.active, 'active'),
              appliesWhen: declaration.conditions,
            },
          ];
        }
      inputs.push(controlGroup(declaration, values, path, depth));
    }
  }
}
