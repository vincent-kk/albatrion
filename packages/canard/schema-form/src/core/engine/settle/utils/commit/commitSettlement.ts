import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { getAliasedDependencyIndex } from '../dependencies/getAliasedDependencyIndex';
import { commitDeriveRules } from './commitDeriveRules';
import { commitExitPolicyValues } from './commitExitPolicyValues';
import { finalizeDeriveTrace } from './finalizeDeriveTrace';
import { publishCommitDelivery } from './publishCommitDelivery';

/**
 * Publish calculated changes, lamps, memoized paths, and one commit number.
 * @param context - Completed calculation including any deferred failure
 * @returns Nothing; all committed observations live on records and runtime
 */
export const commitSettlement = <Self extends FieldNodeRecord<Self>>(
  context: SettlementContext<Self>,
): void => {
  const runtime = context.root.runtime;
  if (runtime.blueprint.capabilities.hasAliasedDependencies)
    getAliasedDependencyIndex(context);
  const development = process.env.NODE_ENV !== 'production';
  if (runtime.blueprint.capabilities.hasDerive) commitDeriveRules(context);
  if (runtime.blueprint.capabilities.hasExpressions)
    commitExitPolicyValues(context);
  if (development) {
    if (context.traceRounds?.length) finalizeDeriveTrace(context);
    runtime.settlementTrace = {
      entry: {
        api: context.entryApi ?? context.kind,
        option: context.option,
      },
      rounds: context.traceRounds ?? [],
      ...(context.deriveBudgetRules
        ? { budget: context.deriveBudgetRules }
        : {}),
    };
  } else delete runtime.settlementTrace;
  publishCommitDelivery(context);
};
