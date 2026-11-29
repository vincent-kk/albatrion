import {
  isEmptyArray,
  isEmptyPlainObject,
  isPlainObject,
} from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { getStaticChoices } from '../../../../behaviors';
import { mergeEffectiveSchema } from '../../../../blueprint';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { HandlerContext } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';
import { readTemplateTypes } from '../selection/readTemplateTypes';
import { readFieldSource } from '../source/readFieldSource';
import { assembleObject } from './assembleObject';
import { interpretValue } from './interpretValue';

/**
 * Read a field and assemble its children without modifying any store slot.
 * @param input - Store and declaration inputs shared by the calculation
 * @param template - Blueprint occurrence to read
 * @param path - Current token address of the occurrence
 * @param parent - Source of the owning field, when present
 * @param supplied - Unsplit source carried by the parent
 * @returns The field's local and published readings
 */
export const projectField = (
  input: SolveInput,
  template: BlueprintNode,
  path: FieldPath,
  parent?: FieldSource,
  supplied?: ModelValue,
): ProjectedField => {
  const source = readFieldSource(input, template, path, parent, supplied);
  const types = readTemplateTypes(template);
  const effective = mergeEffectiveSchema(template, [], { mode: 'runtime' });
  const choices = getStaticChoices(effective);
  const effectiveSchema = effective.schema;
  const schema =
    typeof effectiveSchema === 'boolean' ||
    isPlainObject<Exclude<HandlerContext['jsonSchema'], boolean>>(
      effectiveSchema,
    )
      ? effectiveSchema
      : {};
  const raw = source.value;
  const object = isPlainObject<ModelObject>(raw) ? raw : undefined;
  const isObjectBranch =
    template.strategy === 'branch' &&
    types.includes('object') &&
    (raw === undefined || object !== undefined);
  const children = isObjectBranch
    ? template.childEntries.map(({ name, node }) =>
        projectField(
          input,
          node,
          [...path, name],
          source,
          object && hasOwnProperty(object, name) ? object[name] : undefined,
        ),
      )
    : [];
  const value = isObjectBranch
    ? assembleObject(
        template,
        children,
        choices.propertyOrder,
        object,
        source.extras,
      )
    : interpretValue(raw, types);
  const output =
    choices.omitEmpty &&
    (value === '' ||
      (path.length > 0 && (isEmptyArray(value) || isEmptyPlainObject(value))))
      ? undefined
      : value;
  return {
    source,
    types,
    schemaPath: template.schemaPath,
    schema,
    children,
    value,
    output,
  };
};
