import { batchedWriteScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/batchedWrites';
import { childConsistencyScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/childConsistency';
import { derivedOrderScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/derivedOrder';
import { eventRuleScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/eventRules';
import { fillScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/fills';
import { itemGateScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/itemGates';
import { refreshScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/refresh';
import { settlementScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/settlement';
import { supportLimitScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/supportLimits';
import { unionReadingScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/unionReading';
import { validationRoutingScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/validationRouting';

import { budgetErrorEntries } from './requirement-snapshot/budgetErrors';
import { chainLengthEntries } from './requirement-snapshot/chainLengths';
import { defaultChoiceEntries } from './requirement-snapshot/defaultChoices';
import { defaultAfterWholeWriteEntries } from './requirement-snapshot/defaultsAfterWholeWrites';
import { eventRuleChainEntries } from './requirement-snapshot/eventRuleChains';
import { intermediateEffectEntries } from './requirement-snapshot/intermediateEffects';
import { lateWriterEntries } from './requirement-snapshot/lateWriters';
import { leaveAndReturnEntries } from './requirement-snapshot/leaveAndReturn';
import { parentChildDefaultEntries } from './requirement-snapshot/parentChildDefaults';
import { rankAcrossWaveEntries } from './requirement-snapshot/rankAcrossWaves';
import { rewrittenDerivedTargetEntries } from './requirement-snapshot/rewrittenDerivedTargets';
import { ruleKindOrderEntries } from './requirement-snapshot/ruleKindOrder';
import { sharedItemDeclarationEntries } from './requirement-snapshot/sharedItemDeclarations';
import { stagedRuleEntries } from './requirement-snapshot/stagedRules';
import { terminationEntries } from './requirement-snapshot/termination';
import { undeterminedCandidateEntries } from './requirement-snapshot/undeterminedCandidates';
import type { CatalogueEntry } from './types';

/** Requirement sheet lines and boundary scene records keyed by their source file. */
export const catalogue: readonly CatalogueEntry[] = [
  ...budgetErrorEntries.map(({ line, scene }) => ({
    file: 'requirements/budgetErrors.ts',
    line,
    scene,
  })),
  ...chainLengthEntries.map(({ line, scene }) => ({
    file: 'requirements/chainLengths.ts',
    line,
    scene,
  })),
  ...defaultChoiceEntries.map(({ line, scene }) => ({
    file: 'requirements/defaultChoices.ts',
    line,
    scene,
  })),
  ...defaultAfterWholeWriteEntries.map(({ line, scene }) => ({
    file: 'requirements/defaultsAfterWholeWrites.ts',
    line,
    scene,
  })),
  ...eventRuleChainEntries.map(({ line, scene }) => ({
    file: 'requirements/eventRuleChains.ts',
    line,
    scene,
  })),
  ...intermediateEffectEntries.map(({ line, scene }) => ({
    file: 'requirements/intermediateEffects.ts',
    line,
    scene,
  })),
  ...lateWriterEntries.map(({ line, scene }) => ({
    file: 'requirements/lateWriters.ts',
    line,
    scene,
  })),
  ...leaveAndReturnEntries.map(({ line, scene }) => ({
    file: 'requirements/leaveAndReturn.ts',
    line,
    scene,
  })),
  ...parentChildDefaultEntries.map(({ line, scene }) => ({
    file: 'requirements/parentChildDefaults.ts',
    line,
    scene,
  })),
  ...rankAcrossWaveEntries.map(({ line, scene }) => ({
    file: 'requirements/rankAcrossWaves.ts',
    line,
    scene,
  })),
  ...rewrittenDerivedTargetEntries.map(({ line, scene }) => ({
    file: 'requirements/rewrittenDerivedTargets.ts',
    line,
    scene,
  })),
  ...ruleKindOrderEntries.map(({ line, scene }) => ({
    file: 'requirements/ruleKindOrder.ts',
    line,
    scene,
  })),
  ...sharedItemDeclarationEntries.map(({ line, scene }) => ({
    file: 'requirements/sharedItemDeclarations.ts',
    line,
    scene,
  })),
  ...stagedRuleEntries.map(({ line, scene }) => ({
    file: 'requirements/stagedRules.ts',
    line,
    scene,
  })),
  ...terminationEntries.map(({ line, scene }) => ({
    file: 'requirements/termination.ts',
    line,
    scene,
  })),
  ...undeterminedCandidateEntries.map(({ line, scene }) => ({
    file: 'requirements/undeterminedCandidates.ts',
    line,
    scene,
  })),
  ...batchedWriteScenes.map((scene) => ({
    file: 'scenes/batchedWrites.ts',
    line: scene.id,
    scene,
  })),
  ...childConsistencyScenes.map((scene) => ({
    file: 'scenes/childConsistency.ts',
    line: scene.id,
    scene,
  })),
  ...derivedOrderScenes.map((scene) => ({
    file: 'scenes/derivedOrder.ts',
    line: scene.id,
    scene,
  })),
  ...eventRuleScenes.map((scene) => ({
    file: 'scenes/eventRules.ts',
    line: scene.id,
    scene,
  })),
  ...fillScenes.map((scene) => ({
    file: 'scenes/fills.ts',
    line: scene.id,
    scene,
  })),
  ...itemGateScenes.map((scene) => ({
    file: 'scenes/itemGates.ts',
    line: scene.id,
    scene,
  })),
  ...refreshScenes.map((scene) => ({
    file: 'scenes/refresh.ts',
    line: scene.id,
    scene,
  })),
  ...settlementScenes.map((scene) => ({
    file: 'scenes/settlement.ts',
    line: scene.id,
    scene,
  })),
  ...supportLimitScenes.map((scene) => ({
    file: 'scenes/supportLimits.ts',
    line: scene.id,
    scene,
  })),
  ...unionReadingScenes.map((scene) => ({
    file: 'scenes/unionReading.ts',
    line: scene.id,
    scene,
  })),
  ...validationRoutingScenes.map((scene) => ({
    file: 'scenes/validationRouting.ts',
    line: scene.id,
    scene,
  })),
];
