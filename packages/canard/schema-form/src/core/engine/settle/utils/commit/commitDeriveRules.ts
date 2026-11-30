import { FormErrorCode, SchemaFormError } from '../../../../../errors';
import { evaluateResetInteraction } from '../../../derive/utils/evaluate/evaluateResetInteraction';
import { visitFieldNodes } from '../../../navigation';
import { captureFieldNodeChange, shallowPatch } from '../../../record';
import type { FieldNodeRecord } from '../../../record';
import { FieldNodeState } from '../../../types/state';
import type { SettlementContext } from '../../types/settlement';
import { getDeriveState } from '../derivation/getDeriveState';
import { recordSettlementFailure } from '../errors/recordSettlementFailure';
import { pruneCommittedRuleKeys } from './pruneCommittedRuleKeys';
import { updateCommittedRuleValue } from './updateCommittedRuleValue';

/** State patch that clears the edited and touched flags of a reset occurrence. */
const CLEAN_STATE_PATCH = {
  [FieldNodeState.Edited]: false,
  [FieldNodeState.Touched]: false,
};

/**
 * Publish final rule baselines and clear interaction flags before revision bumps.
 * @param context - Final calculated shape and call-local consumed edge values
 * @returns Nothing; changed records and runtime baselines are updated
 */
export const commitDeriveRules = <Self extends FieldNodeRecord<Self>>(
  context: SettlementContext<Self>,
): void => {
  const state = getDeriveState(context);
  if (!state) return;
  const decision = evaluateResetInteraction(context.root, state);
  if (state.isTraceEnabled && decision.trace.length)
    (context.traceRounds ??= []).push([...decision.trace]);
  for (const failure of decision.failures) {
    recordSettlementFailure(
      context,
      new SchemaFormError(
        FormErrorCode.ExpressionThrew,
        `Reset interaction expression failed at ${failure.schemaPath}`,
        {
          path: failure.sourcePath,
          schemaPath: failure.schemaPath,
          cause: failure.cause,
        },
      ),
      'expression',
    );
  }
  for (const node of decision.nodes) {
    node.__interactionEpoch__ += 1;
    const previous = node.__state__;
    node.__state__ = captureFieldNodeChange(
      node,
      '__state__',
      shallowPatch(node.__state__, CLEAN_STATE_PATCH),
    );
    if (node.__state__ !== previous) context.changedNodes.add(node);
  }
  const runtime = context.root.runtime;
  for (const path of state.visitedSourcePaths)
    pruneCommittedRuleKeys(runtime, path, 'source');
  for (const exited of context.exitedNodes)
    visitFieldNodes(
      exited,
      (node) => {
        pruneCommittedRuleKeys(runtime, node.path, 'occurrence');
      },
      { isOwned: true },
    );
  for (const key of state.activeRuleKeys)
    if (state.consumedRuleValues.has(key))
      updateCommittedRuleValue(
        runtime,
        key,
        'set',
        state.consumedRuleValues.get(key),
      );
};
