import type { CompiledTemplate } from '../../../../__tests__/step-reference/compileSchema/compiledTemplate';
import type { SolveContext } from '../../../../__tests__/step-reference/solve';
import type {
  Lineage,
  Write,
} from '../../../../__tests__/step-reference/types';

/** Facts captured where the reference starts its first Solve after caller input. */
export interface FirstSolveFacts {
  /** Reference declaration layout used for this exact operation. */
  readonly template: CompiledTemplate;
  /** Effective whole writes whose descendants may have stale keys. */
  readonly whole: ReadonlySet<string>;
  /** Effective payloads handed to the reference source writer. */
  readonly writes: readonly (Write & { readonly lineage: Lineage })[];
  /** Scope and protected values available before any schema reactions. */
  readonly loadInitial: SolveContext['loadInitial'];
  /** Lineage inherited by this caller operation. */
  readonly lineage: Lineage;
  /** Charges already held by the reference settlement. */
  readonly counts: ReadonlyMap<string, number>;
}
