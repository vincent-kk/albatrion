import { budgetErrorEntries } from './budgetErrors';
import { chainLengthEntries } from './chainLengths';
import { defaultChoiceEntries } from './defaultChoices';
import { defaultAfterWholeWriteEntries } from './defaultsAfterWholeWrites';
import { eventRuleChainEntries } from './eventRuleChains';
import { intermediateEffectEntries } from './intermediateEffects';
import { lateWriterEntries } from './lateWriters';
import { leaveAndReturnEntries } from './leaveAndReturn';
import { parentChildDefaultEntries } from './parentChildDefaults';
import { rankAcrossWaveEntries } from './rankAcrossWaves';
import { rewrittenDerivedTargetEntries } from './rewrittenDerivedTargets';
import { ruleKindOrderEntries } from './ruleKindOrder';
import { sharedItemDeclarationEntries } from './sharedItemDeclarations';
import { stagedRuleEntries } from './stagedRules';
import { terminationEntries } from './termination';
import type { RequirementEntry } from './types';
import { undeterminedCandidateEntries } from './undeterminedCandidates';

/** Every family of the sheet, keyed by the runner that asserts it. */
export const REQUIREMENT_FAMILIES: Readonly<
  Record<string, readonly RequirementEntry[]>
> = {
  'intermediate-effects': intermediateEffectEntries,
  'default-choices': defaultChoiceEntries,
  'chain-lengths': chainLengthEntries,
  'budget-errors': budgetErrorEntries,
  'undetermined-candidates': undeterminedCandidateEntries,
  'late-writers': lateWriterEntries,
  'rule-kind-order': ruleKindOrderEntries,
  'leave-and-return': leaveAndReturnEntries,
  'parent-child-defaults': parentChildDefaultEntries,
  'defaults-after-whole-writes': defaultAfterWholeWriteEntries,
  'rank-across-waves': rankAcrossWaveEntries,
  'event-rule-chains': eventRuleChainEntries,
  'shared-item-declarations': sharedItemDeclarationEntries,
  termination: terminationEntries,
  'staged-rules': stagedRuleEntries,
  'rewritten-derived-targets': rewrittenDerivedTargetEntries,
};
