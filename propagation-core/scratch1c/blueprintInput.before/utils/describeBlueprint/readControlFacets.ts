import type { BlueprintSchema } from '../../../../blueprint';
import type {
  ContributionInput,
  ExpressionInput,
} from '../../../types/engineContract/formInput';
import type { BuildScope } from '../../types/buildScope';
import { describeExpression } from './describeExpression';
import { readExpressionReads } from './readExpressionReads';
import { isRecord } from './utils/isRecord';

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
 * @returns The members, each absent when not authored
 */
export function readControlFacets(
  scope: BuildScope,
  schema: BlueprintSchema,
  schemaPath: string,
  isNodeScope: boolean,
): ControlFacets {
  if (typeof schema !== 'object') return {};
  const controls = isNodeScope && isRecord(schema.controls) ? schema.controls : {};
  const options = isRecord(schema.options) ? schema.options : {};
  const control = (key: string): boolean | ExpressionInput | undefined => {
    const value = controls[key];
    if (typeof value === 'boolean') return value;
    const expression = scope.expressionsByPath.get(`${schemaPath}/controls/${key}`);
    return expression && describeExpression(scope, expression);
  };
  const derived = control('derived');
  const inactiveValue = controls.inactiveValue;
  const injectTo = controls.injectTo;
  const watch = controls.watch;
  const flags = { visible: control('visible'), readOnly: control('readOnly'), disabled: control('disabled') };
  return {
    ...(schema.readOnly === true && { readOnly: true }),
    ...(Object.values(flags).some((flag) => flag !== undefined) && { flags }),
    ...('default' in controls ? { default: { value: controls.default } }
      : 'default' in schema ? { default: { value: schema.default } } : {}),
    ...(typeof derived === 'object' && { derived: { expression: derived } }),
    ...('inactiveValue' in controls && {
      inactiveValue: typeof inactiveValue === 'function'
        ? { resolve: (output: unknown, site: unknown) => inactiveValue(output, site) }
        : { value: inactiveValue },
    }),
    ...('unsetOnInactive' in controls && { unsetOnInactive: control('unsetOnInactive') }),
    ...(typeof options.omitEmpty === 'boolean' && { omitEmpty: options.omitEmpty }),
    ...(typeof options.omitTrailingEmpty === 'boolean' && { omitTrailingEmpty: options.omitTrailingEmpty }),
    ...(Array.isArray(options.propertyOrder) && { propertyOrder: options.propertyOrder }),
    ...(Array.isArray(schema.required) && { required: schema.required }),
    ...(watch !== undefined && { watch: readExpressionReads(([] as unknown[]).concat(watch).map(String)) }),
    ...('resetInteraction' in controls && { resetInteraction: control('resetInteraction') }),
    ...(typeof injectTo === 'function' && {
      injectTo: { schemaPath: `${schemaPath}/controls/injectTo`, handle: (value: unknown, site: unknown) => injectTo(value, site) },
    }),
  };
}
