import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { ModelValue } from '../../../types/modelData';
import type {
  InjectFiring,
  InjectReturns,
  InjectionRefusal,
} from '../../../types/reactions';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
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
 * @param attachment - Charged declaration with shared context and destination candidates.
 * @param value - Published reading of the attached field, possibly absent.
 * @returns All entries from this call or one failure outcome and no entries.
 */
export function invokeInject(
  attachment: InjectFiring,
  value: ModelValue,
): InjectEvaluation {
  const { context, handler, rule, inputTemplate, inputState } = attachment;
  const { instance, declaration, schemaPath } = rule;
  const evaluation = { instance, declaration };
  try {
    const returned = handler(
      copyCallerInput(value),
      isolateHandlerContext(context),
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
        error: new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `Derive expression failed at ${schemaPath}`,
          { path: context.dataPath, schemaPath, cause },
        ),
      },
    };
  }
}
