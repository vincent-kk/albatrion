import { append } from '../append';
import type { SchemaDeclaration } from './compiledTemplate';
import { controlGroup } from './controlGroup';
import { schemaRecord } from './schemaRecord';
import { validateChildControls } from './validateChildControls';

/**
 * Collect controls of a fragment for each declared direct child.
 * @param declaration - Fragment owning the corresponding property declaration.
 * @param depth - Data depth of the owning fragment.
 * @returns Child-addressed controls when specified.
 */
export function fragmentControls(
  declaration: SchemaDeclaration,
  depth: number,
): SchemaDeclaration | undefined {
  if (!declaration.fragment) return;
  const controls = schemaRecord(declaration.schema.controls ?? {}, 'controls');
  const { active, ...settings } = controls;
  if (!Object.keys(settings).length) return;
  validateChildControls(settings);
  return controlGroup(
    declaration,
    settings,
    append(declaration.schemaPath, 'controls'),
    depth,
  );
}
