import type { Blueprint } from '@/schema-form/core/engine/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeContext,
  settleFieldNodeFormReset,
  settleFieldNodeMount,
  settleFieldNodeSubtreeReset,
  settleFieldNodeValue,
} from '../../entries';
import { collectRetainedSlotSources } from '../fixtures/collectRetainedSlotSources';
import type { gateSelectionCases } from '../fixtures/gateSelectionCases';

/**
 * Run one authored history and capture values, shape, delivery order and failures.
 * @param fixture - Fixed verifier boundary and its input history
 * @param configure - Internal mode hook before the first baseline evaluation
 * @param observe - Optional extra observation of the root, recorded as `extra` after every settlement
 * @param snapshot - Optional checkpoint copier before later settlements can mutate retained payloads
 * @returns Deterministic observations immediately after every settlement
 */
export const runGateSelectionCase = (
  fixture: (typeof gateSelectionCases)[number],
  configure: (analysis: Blueprint) => void = () => {},
  observe?: (root: PlainNode) => unknown,
  snapshot?: (observation: unknown) => unknown,
) => {
  const { root, visits } = createTestTree(
    fixture.schema,
    undefined,
    {},
    configure,
  );
  root.runtime.context = { gate: () => true };
  const observations: unknown[] = [];
  const capture = (failure: unknown): void => {
    const nodes: unknown[] = [];
    const pending: PlainNode[] = [root];
    while (pending.length) {
      const node = pending.pop()!;
      nodes.push({
        path: node.path,
        kind: node.blueprintNode.kind,
        schema: node.__schema__,
        source: node.source,
        extras: node.extras,
        storedValue: node.__value__,
        storedOutputValue: node.__outputValue__,
        isActive: node.isActive,
        isVisible: node.isVisible,
        isDisabled: node.isDisabled,
        revisions: node.__revisionLedger__,
        pendingRevisionMask: node.__pendingRevisionMask__,
        delivery: node.__pendingDelivery__,
        deliveryChanges: node.__deliveryChanges__,
      });
      const children = node.children ?? [];
      for (let index = children.length - 1; index >= 0; index--)
        if (children[index].__parent__ === node) pending.push(children[index]);
    }
    const observation = {
      nodes,
      failure: failure instanceof Error ? failure.message : failure,
      diagnostics: { ...root.runtime.diagnostics },
      commit: root.runtime.commitNumber,
      globalState: { ...root.runtime.globalState },
      latent: collectRetainedSlotSources(root),
      deliveries: [...(root.runtime.deliveries ?? [])].map((node) => node.path),
      visits: [...visits],
      ...(observe ? { extra: observe(root) } : {}),
    };
    observations.push(snapshot ? snapshot(observation) : observation);
  };
  let failure: unknown;
  try {
    settleFieldNodeMount(root, fixture.input, WriteOption.Overwrite);
  } catch (cause) {
    failure = cause;
  }
  capture(failure);
  for (const write of fixture.writes) {
    let target = root;
    for (const segment of write.path?.slice(1).split('/') ?? [])
      target =
        target.__childrenByName__![
          segment.replace(/~1/g, '/').replace(/~0/g, '~')
        ];
    failure = undefined;
    try {
      if (write.context) settleFieldNodeContext(root, write.context);
      if (write.reset === 'form')
        settleFieldNodeFormReset(root, write.value, WriteOption.Overwrite);
      else if (write.reset === 'subtree')
        settleFieldNodeSubtreeReset(target, WriteOption.Overwrite);
      else
        settleFieldNodeValue(
          target,
          write.value,
          write.merge ? WriteOption.Merge : WriteOption.Overwrite,
          write.merge
            ? FieldNodeWriteKind.CallerPartial
            : FieldNodeWriteKind.CallerReplace,
        );
    } catch (cause) {
      failure = cause;
    }
    capture(failure);
  }
  return observations;
};
