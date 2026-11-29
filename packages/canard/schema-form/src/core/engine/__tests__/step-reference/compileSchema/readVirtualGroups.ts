import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { isRecord } from '../isRecord';
import type { Schema } from '../types';
import type { CompiledTemplate, SchemaDeclaration } from './compiledTemplate';
import { schemaRecord } from './schemaRecord';

/** An authored sibling view and its independent compilation input. */
interface VirtualGroup {
  /** Data key exposed on the owning object. */
  name: string;
  /** Authored metadata included in the handler's effective schema. */
  schema: Schema;
  /** Real sibling keys supplying the view's ordered values. */
  members: readonly string[];
  /** Declaration carrying the view's own controls. */
  input: SchemaDeclaration;
}

/**
 * Validate and read source-less sibling views from an object's base declaration.
 * @param template - The owner whose real children have already been compiled.
 * @returns Views in authored order, following the owner's existing child slots.
 */
export function readVirtualGroups(template: CompiledTemplate): VirtualGroup[] {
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
        fields.some((member) => !template.properties.has(member)) ||
        template.properties.has(name)
      )
        throw new OutsideReferenceError('options.virtual.' + name);
      if (
        Object.keys(schemaRecord(controls, 'controls')).some(
          (key) => key !== 'active' && key !== 'injectTo',
        )
      )
        throw new OutsideReferenceError(
          'options.virtual.' + name + '.controls',
        );
      result.push({
        name,
        schema,
        members: fields,
        input: {
          schema: { controls },
          schemaPath: append(declaration.schemaPath + '/options/virtual', name),
          rank: [
            ...declaration.rank,
            0,
            template.properties.size + result.length,
          ],
          conditions: [],
        },
      });
    }
  }
  return result;
}
