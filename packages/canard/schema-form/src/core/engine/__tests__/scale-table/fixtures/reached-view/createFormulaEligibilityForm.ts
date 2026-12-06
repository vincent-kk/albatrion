import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ModelObject } from '../../../../settle/solve/types/modelObject';
import type { ReachedViewScenario } from './ReachedViewScenario';

type EligibilityScenario = Extract<
  ReachedViewScenario,
  'formula-dormant' | 'formula-omission' | 'formula-recursion' | 'formula-origin-dormant'
>;

/**
 * Build records with a selected formula and a dormant position in a separate item layout.
 * @param width - Installed record extent
 * @param variant - Container context for the same scalar write
 * @returns Authored schema and input to mount in either engine.
 */
export function createFormulaEligibilityForm(width: number, variant: EligibilityScenario): {
  schema: AuthoredSchema;
  value: ModelObject;
} {
  const result: AuthoredSchema = variant === 'formula-origin-dormant'
    ? { type: 'object', controls: { derived: '({ value: ../input * 2 })' }, properties: { value: { type: 'number' } } }
    : { type: 'number', controls: { derived: '../input * 2' } };
  const extra: Record<string, AuthoredSchema> = variant === 'formula-recursion'
    ? { branch: { $ref: '#/$defs/record' } }
    : variant === 'formula-omission'
      ? { empty: { type: 'object', options: { omitEmpty: true }, properties: { text: { type: 'string', options: { omitEmpty: true } } } } }
      : {};
  const row = {
    input: 1, spare: 0, kept: 7,
    result: variant === 'formula-origin-dormant' ? { value: 2 } : 2,
    ...(variant === 'formula-recursion' && { branch: { value: 1, next: { value: 2 } } }),
    ...(variant === 'formula-omission' && { empty: { text: '' } }),
  };
  return {
    schema: {
      type: 'object',
      $defs: {
        secondary: { type: ['object', 'array'], properties: { parked: { type: 'number' } } },
        record: { type: 'object', properties: { value: { type: 'number' }, next: { $ref: '#/$defs/record' } } },
      },
      properties: {
        rows: {
          type: 'array',
          allOf: [{
            controls: { active: 'true' },
            items: { type: 'object', properties: {
              input: { type: 'number' }, spare: { type: 'number' }, kept: { type: 'number' }, result, ...extra,
            } },
          }, {
            controls: { active: 'false' },
            items: { $ref: '#/$defs/secondary' },
          }],
        },
      },
    },
    value: { rows: Array.from({ length: width }, () => row) },
  };
}
