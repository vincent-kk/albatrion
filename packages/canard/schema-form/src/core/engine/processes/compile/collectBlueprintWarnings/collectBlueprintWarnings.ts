import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type {
  Blueprint,
  BlueprintDiagnostic,
  BlueprintOptions,
} from '../../../structures/blueprint';
import { collectInlineTerminalWarnings } from './utils/collectInlineTerminalWarnings';
import { getWarningBranchFragmentIds } from './utils/getWarningBranchFragmentIds';
import { collectDeclarationWarnings } from './utils/collectDeclarationWarnings';

/**
 * Collect advisory records only when a consumer explicitly requests diagnostics.
 * @param blueprint - Completed immutable graph retaining original declarations
 * @param collect - Requested collector; absent consumers cause no warning traversal
 * @returns Nothing; each code/location/discriminating-key occurrence is delivered once
 */
export const collectBlueprintWarnings = (
  blueprint: Blueprint,
  collect: BlueprintOptions['collect'],
): void => {
  if (!collect) return;
  const branches = getWarningBranchFragmentIds(blueprint);
  const seen = new Set<string>();
  const emit = (diagnostic: BlueprintDiagnostic): void => {
    const key = `${diagnostic.code}:${diagnostic.schemaPath}:${diagnostic.details.keyword ?? EMPTY_STRING}`;
    if (seen.has(key)) return;
    seen.add(key);
    collect(
      process.env.NODE_ENV !== 'production'
        ? Object.freeze(diagnostic)
        : diagnostic,
    );
  };
  for (const node of blueprint.nodes) {
    if (
      node.strategyCapability.kind === NODE_STRATEGY_TERMINAL &&
      !(
        node.childEntries.length ||
        node.prefixItems ||
        node.item ||
        node.materializeChildren
      )
    )
      collectInlineTerminalWarnings(node, emit);
    for (const declaration of node.declarations) {
      collectDeclarationWarnings(node, declaration, branches, emit);
    }
  }
};
