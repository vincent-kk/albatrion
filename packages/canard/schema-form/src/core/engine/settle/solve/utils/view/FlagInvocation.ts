import type { PropertyDeclaration } from '../../../../blueprint';
import type { FlagAttempt } from './FlagAttempt';

/** Working invocation data bound at the selected occurrence before publication. */
export interface FlagInvocation {
  readonly schemaPath: string;
  readonly host: string;
  readonly declaration: PropertyDeclaration;
  readonly first: boolean;
  readonly context: boolean;
  /** Addresses resolved before the attempt returned or threw. */
  readonly reads: readonly { readonly path: string }[];
  readonly proof?: FlagAttempt['proof'];
}
