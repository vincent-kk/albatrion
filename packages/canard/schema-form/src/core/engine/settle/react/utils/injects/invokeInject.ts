import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type {
  InjectFiring,
  InjectReturns,
  InjectionRefusal,
} from '../../../types/reactions';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { FieldReading, SolvedBaseline } from '../../../types/solvedState';
import { readHandlerContext } from '../../../utils/readings/readHandlerContext';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { isolateHandlerContext } from './isolateHandlerContext';
import { normalizeInjectWrites } from './normalizeInjectWrites';

/** One fulfilled or rejected handler call and its ordered entries. */
interface InjectEvaluation {
  /** Defined returns detached from the handler and its arguments. */
  readonly writes: InjectReturns['writes'];
  /** Success, or a failure attributed to the same charged occurrence. */
  readonly evaluation: DeclarationEvaluation;
  /** First address that could not be normalized before consulting the working schema. */
  readonly refusal?: InjectionRefusal;
}

/**
 * Run one handler against private data and attribute an exception to its rule.
 * @param attachment - Charged declaration with its own coordinates and destination candidates.
 * @param field - Published reading and typed address of the attached field.
 * @param view - Sealed view the handler fires on, which supplies its context.
 * @returns All entries from this call or one failure outcome and no entries.
 */
export function invokeInject(
  attachment: InjectFiring,
  field: Pick<FieldReading, 'output' | 'path'>,
  view: SolvedBaseline,
): InjectEvaluation {
  const { context, handler, rule, inputTemplate, inputState } = attachment;
  const { instance, declaration, schemaPath } = rule;
  const evaluation = { instance, declaration };
  // Read outside the handler's error scope: a broken view invariant is the engine's failure.
  const handlerContext = readHandlerContext(view, instance);
  try {
    const returned = handler(
      copyCallerInput(field.output),
      isolateHandlerContext(handlerContext),
    );
    const { writes, rejectedAddress } = normalizeInjectWrites(
      returned,
      context.dataPath,
      rule,
      inputTemplate,
      inputState,
    );
    return {
      writes,
      evaluation,
      refusal:
        rejectedAddress === undefined
          ? undefined
          : { path: rejectedAddress, address: rejectedAddress },
    };
  } catch (cause) {
    return {
      writes: EMPTY_ARRAY,
      evaluation: {
        ...evaluation,
        reportingDeclaration: {
          id: attachment.preorder,
          order: attachment.order,
        },
        occurrence: field.path,
        error: new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `Derive expression failed at ${schemaPath}`,
          { path: context.dataPath, schemaPath, cause },
        ),
      },
    };
  }
}
