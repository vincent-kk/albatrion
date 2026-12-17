import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  SCHEMA_KEYWORD_DEFAULT,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { CallbackSite } from '../../../../structures/contract/types/calculator';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { readControl } from './readControlFacets/readControl';
import { readInjectionContext } from './readControlFacets/readInjectionContext';
import { readExpressionReads } from './readExpressionReads';

/** The model-read members a contribution's own schema supplies. */
type ControlFacets = Pick<
  ContributionInput,
  | 'readOnly' | 'flags' | 'default' | 'derived' | 'inactiveValue' | 'unsetOnInactive' | 'omitEmpty'
  | 'omitTrailingEmpty' | 'propertyOrder' | 'required' | 'watch' | 'resetInteraction' | 'injectTo'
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
  const own: Readonly<Record<string, unknown>> = isPlainObject(schema.controls) ? schema.controls : {};
  const controls = isNodeScope ? own : {};
  const authored = source ?? own;
  const options = isPlainObject(schema.options) ? schema.options : {};
  const derived = readControl(scope, controls, authored, schemaPath, CONTROL_KEY.derived);
  const inactiveValue = controls.inactiveValue;
  const injectTo = controls.injectTo;
  const watch = controls.watch;
  const flags = {
    visible: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.visible),
    readOnly: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.readOnly),
    disabled: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.disabled),
  };
  return {
    ...(schema.readOnly === true && { readOnly: true }),
    ...(Object.values(flags).some((flag) => flag !== undefined) && { flags }),
    ...(CONTROL_KEY.default in controls ? { default: { value: controls.default, schemaPath: `${schemaPath}/controls/default` } }
      : SCHEMA_KEYWORD_DEFAULT in schema ? { default: { value: schema.default } } : {}),
    ...(typeof derived === 'object' ? { derived: { expression: derived } }
      : hasOwnProperty(controls, CONTROL_KEY.derived) ? { derived: undefined } : {}),
    ...(CONTROL_KEY.inactiveValue in controls && {
      inactiveValue: typeof inactiveValue === 'function'
        ? { resolve: (output: unknown, site: unknown) => inactiveValue(output, site) }
        : { value: inactiveValue },
    }),
    ...(CONTROL_KEY.unsetOnInactive in controls && { unsetOnInactive: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.unsetOnInactive) }),
    ...(typeof options.omitEmpty === 'boolean' && { omitEmpty: options.omitEmpty }),
    ...(typeof options.omitTrailingEmpty === 'boolean' && { omitTrailingEmpty: options.omitTrailingEmpty }),
    ...(Array.isArray(options.propertyOrder) && { propertyOrder: options.propertyOrder }),
    ...(Array.isArray(schema.required) && { required: schema.required }),
    ...(watch !== undefined && { watch: readExpressionReads(new Array<unknown>().concat(watch).map(String)) }),
    ...(CONTROL_KEY.resetInteraction in controls && { resetInteraction: readControl(scope, controls, authored, schemaPath, CONTROL_KEY.resetInteraction) }),
    ...(typeof injectTo === 'function' && {
      injectTo: {
        schemaPath: `${schemaPath}/controls/injectTo`,
        handle: (value: unknown, site: CallbackSite) =>
          injectTo(value, readInjectionContext(site)),
      },
    }),
  };
}
