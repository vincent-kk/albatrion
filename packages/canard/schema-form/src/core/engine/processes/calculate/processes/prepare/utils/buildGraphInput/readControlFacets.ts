import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  SCHEMA_KEYWORD_DEFAULT,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { CallbackSite } from '../../../../structures/contract/types/calculator';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { getControlPath } from './readControlFacets/getControlPath';
import { readControl } from './readControlFacets/readControl';
import { readInjectionContext } from './readControlFacets/readInjectionContext';
import { readOutputOptions } from './readControlFacets/readOutputOptions';
import { readExpressionReads } from './readExpressionReads';

/** The model-read members a contribution's own schema supplies. */
type ControlFacets = Pick<
  ContributionInput,
  | 'readOnly' | 'flags' | 'default' | 'derived' | 'omitEmpty'
  | 'omitTrailingEmpty' | 'propertyOrder' | 'required' | 'watch' | 'resetInteraction' | 'inject'
>;

/**
 * Read the keywords the model reads from one contribution's schema. Controls count only for a contribution that
 * targets its own field (`scope: 'node'`); a fragment's controls address its children. A control authored as a
 * string is the compiled expression at its address.
 * @param scope - The build's caches
 * @param schema - The contribution's schema
 * @param schemaPath - The contribution's authored address
 * @param isNodeScope - Whether the controls target this contribution's own field
 * @param source - The controls authored at `schemaPath` when `schema` is a reduced copy of them (a group element's);
 * absent when `schema` holds them
 * @returns The members, each absent when not authored
 */
export function readControlFacets(
  scope: BuildScope,
  schema: BlueprintSchema,
  schemaPath: string,
  isNodeScope: boolean,
  source?: Readonly<Record<string, unknown>>,
): ControlFacets {
  if (typeof schema !== 'object') return {};
  const own = isPlainObject(schema.controls) ? schema.controls : undefined;
  const controls: Readonly<Record<string, unknown>> = isNodeScope && own ? own : {};
  const authored = source ?? own;
  const options = isPlainObject(schema.options) ? schema.options : {};
  const derived = authored && readControl(scope, controls, authored, schemaPath, CONTROL_KEY.derived);
  const inject = controls.inject;
  const watch = controls.watch;
  const flags = authored && {
    visible: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.visible),
    readOnly: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.readOnly),
    disabled: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.disabled),
  };
  return {
    ...(schema.readOnly === true && { readOnly: true }),
    ...(flags && Object.values(flags).some((flag) => flag !== undefined) && { flags }),
    ...(CONTROL_KEY.default in controls ? { default: { value: controls.default, schemaPath: getControlPath(schemaPath, CONTROL_KEY.default) } }
      : SCHEMA_KEYWORD_DEFAULT in schema ? { default: { value: schema.default } } : {}),
    ...(typeof derived === 'object' ? { derived: { expression: derived } }
      : typeof controls.derived === 'string' ? {
        derived: {
          isBlank: true,
          // A switch away from this declaration changes the observed formula even if the field already has a value.
          expression: Object.freeze({
            schemaPath: getControlPath(schemaPath, CONTROL_KEY.derived),
            reads: EMPTY_ARRAY,
            evaluate: () => undefined,
          }),
        },
      } : {}),
    ...readOutputOptions(options),
    ...(Array.isArray(options.propertyOrder) && { propertyOrder: options.propertyOrder }),
    ...(Array.isArray(schema.required) && { required: schema.required }),
    // A single string supplies no paths, just as in the effective schema's watchValues.
    ...(Array.isArray(watch) ? { watch: readExpressionReads(watch.map(String)) }
      : typeof watch === 'string' ? { watch: EMPTY_ARRAY } : {}),
    ...(authored && CONTROL_KEY.resetInteraction in controls && { resetInteraction: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.resetInteraction) }),
    ...(typeof inject === 'function' && {
      inject: {
        schemaPath: getControlPath(schemaPath, 'inject'),
        handle: (value: unknown, site: CallbackSite) =>
          inject(value, readInjectionContext(site)),
      },
    }),
  };
}
