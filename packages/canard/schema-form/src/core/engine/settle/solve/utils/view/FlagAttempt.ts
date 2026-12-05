import type { BlueprintExpression } from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';

/** A real flag invocation at a selected facet and its completed pure proof. */
export interface FlagAttempt {
  readonly facet: number;
  readonly control: string;
  readonly reports: boolean;
  readonly proof?: {
    readonly expression: BlueprintExpression;
    readonly instance: InstanceId;
    readonly reads: readonly { readonly path: string; readonly value: unknown }[];
    readonly result: boolean;
  };
}
