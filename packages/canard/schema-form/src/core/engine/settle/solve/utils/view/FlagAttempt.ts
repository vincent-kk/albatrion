import type { BlueprintExpression, PropertyDeclaration } from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';

/** One presentation invocation in occurrence order and any complete success proof. */
export interface FlagAttempt {
  readonly schemaPath: string;
  readonly host: string;
  readonly declaration: PropertyDeclaration;
  readonly facet?: number;
  readonly proof?: {
    readonly expression: BlueprintExpression;
    readonly instance: InstanceId;
    readonly reads: readonly { readonly path: string; readonly value: unknown }[];
    readonly result: boolean;
  };
}
