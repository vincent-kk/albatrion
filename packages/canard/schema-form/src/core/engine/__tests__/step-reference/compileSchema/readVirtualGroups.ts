import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { compileExpression } from '../compileExpression';
import { isRecord } from '../isRecord';
import type { Schema } from '../types';
import type { CompiledTemplate, SchemaDeclaration } from './compiledTemplate';
import { schemaRecord } from './schemaRecord';

/** An authored sibling view and its independent compilation input. */
export interface VirtualGroup {
  /** Data key exposed on the owning object. */
  name: string;
  /** Authored metadata included in the handler's effective schema. */
  schema: Schema;
  /** Real sibling keys supplying the view's ordered values. */
  members: readonly string[];
  /** Declaration carrying the view's own controls: `active` and `injectTo`. */
  input: SchemaDeclaration;
  /** The base declaration of the owning object, whose conditions enclose the group. */
  owner: SchemaDeclaration;
  /** Authored `default` and `derived` the group declares for its members. */
  memberControls: Schema;
}

/**
 * Validate and read source-less sibling views from an object's base declaration.
 * @param template - The owner, whose base schema is already fixed.
 * @param propertyNames - Real property names the owner's declarations admit.
 * @param depth - Data depth of the owner, one above the group's condition host.
 * @returns Views in authored order, ranked after the owner's real children.
 * @throws OutsideReferenceError for an overlay group, an unknown key, a member that is not a real property, or a `default` that is not a tuple as long as the members.
 */
export function readVirtualGroups(
  template: CompiledTemplate,
  propertyNames: readonly string[],
  depth: number,
): VirtualGroup[] {
  const result: VirtualGroup[] = [];
  for (const declaration of template.declarations) {
    if (declaration.controlGroup) continue;
    const options = declaration.schema.options;
    if (!isRecord(options) || !hasOwnProperty(options, 'virtual')) continue;
    if (declaration.schema !== template.schema || declaration.fragment)
      throw new OutsideReferenceError('overlay options.virtual');
    for (const [name, input] of Object.entries(
      schemaRecord(options.virtual, 'options.virtual'),
    )) {
      const schema = schemaRecord(input, 'options.virtual');
      const { fields, controls = {} } = schema;
      if (
        Object.keys(schema).some(
          (key) => key !== 'fields' && key !== 'controls',
        ) ||
        !Array.isArray(fields) ||
        !fields.every((member) => typeof member === 'string') ||
        fields.some((member) => !propertyNames.includes(member)) ||
        propertyNames.includes(name)
      )
        throw new OutsideReferenceError('options.virtual.' + name);
      const {
        default: defaultTuple,
        derived,
        ...own
      } = schemaRecord(controls, 'controls');
      if (
        Object.keys(own).some((key) => key !== 'active' && key !== 'injectTo')
      )
        throw new OutsideReferenceError(
          'options.virtual.' + name + '.controls',
        );
      if (
        defaultTuple !== undefined &&
        (!Array.isArray(defaultTuple) || defaultTuple.length !== fields.length)
      )
        throw new OutsideReferenceError(
          'options.virtual.' + name + '.controls.default',
        );
      const schemaPath = append(declaration.schemaPath + '/options/virtual', name);
      result.push({
        name,
        schema,
        members: fields,
        input: {
          schema: { controls: own },
          schemaPath,
          rank: [...declaration.rank, 0, propertyNames.length + result.length],
          conditions: hasOwnProperty(own, 'active')
            ? [
                {
                  kind: 'active',
                  schemaPath: append(append(schemaPath, 'controls'), 'active'),
                  depth: depth + 1,
                  expression: compileExpression(own.active, 'active'),
                  appliesWhen: declaration.conditions,
                },
              ]
            : [],
        },
        owner: declaration,
        memberControls: Object.fromEntries(
          Object.entries(schemaRecord(controls, 'controls')).filter(
            ([key]) => key === 'default' || key === 'derived',
          ),
        ),
      });
    }
  }
  return result;
}
