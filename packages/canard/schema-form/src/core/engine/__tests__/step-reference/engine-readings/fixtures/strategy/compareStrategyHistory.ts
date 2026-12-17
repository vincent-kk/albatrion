import { vi } from 'vitest';

import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { mountFieldNode } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';
import { isJSONSchemaError } from '@/schema-form/errors';

import { applyAction } from '../../../../differential-probe/engine/applyAction';
import { createEngine } from '../../../../differential-probe/engine/createEngine';
import { readPaths } from '../../../../differential-probe/engine/readPaths';
import { spySettlement } from '../../../../differential-probe/engine/spySettlement';
import { observeBoundaryExit } from '../../../../fixtures/observeBoundaryExit';
import { readEngineSettlement } from '../../../../fixtures/readEngineSettlement';
import { readUnreportedExit } from '../../../../fixtures/readUnreportedExit';
import type { publishOperationOutcome } from '../../../../../processes/calculate/processes/reflect/utils/outcome/publishOperationOutcome';
import { listLiveReadings } from '../../../../../processes/calculate/__tests__/fixtures/listLiveReadings';
import { compareHandlerCounts } from './compareHandlerCounts';
import { compareStrategyObservations } from './compareStrategyObservations';
import { isStrategyBatch } from './isStrategyBatch';
import { readClosingStrategyCalls } from './readClosingStrategyCalls';
import { readEngineStrategy } from './readEngineStrategy';
import { readEngineWarnings } from './readEngineWarnings';
import { readPublishedInteractionResets } from './readPublishedInteractionResets';
import { readStrategyDelivery } from './readStrategyDelivery';
import { replayReferenceStrategy } from './replayReferenceStrategy';
import { sumHandlerCounts } from './sumHandlerCounts';
import type {
  PublishedInteractionOutcome,
  StrategyDifference,
  StrategyHandlerCall,
  StrategyHistory,
} from './types';

/** The publishing function's inputs needed by the transparent test wrapper. */
type Publish = typeof publishOperationOutcome;

/** Active history capture for the hoisted publication mock. */
const capture = vi.hoisted(
  (): { outcomes?: PublishedInteractionOutcome[] } => ({}),
);

vi.mock('../../../../../processes/calculate/processes/reflect', async (importOriginal) => {
  const actual = await importOriginal<{ publishOperationOutcome: Publish }>();
  return {
    ...actual,
    publishOperationOutcome: (...args: Parameters<Publish>) => {
      const [, engine, , outcome] = args;
      if (outcome.kind === 'settled' && capture.outcomes)
        capture.outcomes.push({
          clearedInteractions: outcome.interactionClears.map(({ ref }) => ref),
          published: {
            fields: new Map(listLiveReadings(engine).map(({ ref, path }) => [
              ref,
              { context: { dataPath: path } },
            ])),
          },
        });
      return actual.publishOperationOutcome(...args);
    },
  };
});

/**
 * Compare production with the complete reference history and collect exact differences.
 * @param form - Shared authored input, with the expected boundary count pinned.
 * @param onExit - Optional engine-only observation of synchronous binding transport.
 * @returns Differences and the number of reference and engine boundaries actually observed.
 */
export function compareStrategyHistory(
  form: StrategyHistory,
  onExit?: (
    label: string,
    exit: ReturnType<typeof observeBoundaryExit>,
  ) => void,
) {
  const reference = replayReferenceStrategy(form);
  const referenceCount = reference.reduce(
    (count, { steps, operation }) =>
      count + steps.length + Number(isStrategyBatch(operation)),
    0,
  );
  let engine: ReturnType<typeof createEngine>;
  try {
    engine = createEngine(form);
  } catch (error) {
    if (!isJSONSchemaError(error) || typeof error.details.refusal === 'string') throw error;
    return {
      referenceCount,
      comparedCount: 1,
      differences: compareStrategyObservations(
        form.name,
        'construction',
        new Map([
          [
            String(error.details.schemaPath ?? '#'),
            {
              construction: {
                code: error.code,
                message: error.message,
                details: error.details,
              },
            },
          ],
        ]),
        new Map([
          [
            String(error.details.schemaPath ?? '#'),
            { construction: 'mounted' },
          ],
        ]),
      ),
    };
  }
  const differences: StrategyDifference[] = [];
  const spies = spySettlement();
  const outcomes: PublishedInteractionOutcome[] = [];
  capture.outcomes = outcomes;
  let comparedCount = 0;
  let identities = new Map<FieldNode, string>();
  let interactionEpochs = new Map<FieldNode, number>();
  try {
    for (const [
      index,
      { operation, entry, steps, final, delivered, callArguments, budget },
    ] of reference.entries()) {
      const before = index === 0 ? new Map() : readPaths(engine.root);
      const beforeDiagnostic =
        index !== 0 &&
        readEngineSettlement(engine.root).isDiagnostic;
      const entryIdentities = identities;
      const entryEpochs = interactionEpochs;
      outcomes.length = 0;
      engine.deliveries.length =
        engine.reports.length =
        engine.changes.length =
          0;
      engine.watch(engine.root);
      for (const { node } of before.values()) engine.watch(node);
      const isBatch = isStrategyBatch(operation);
      const label =
        index +
        ' ' +
        ('kind' in operation ? operation.kind : 'write') +
        ('path' in operation ? ' ' + operation.path : '');
      let exit: ReturnType<typeof observeBoundaryExit>;
      if (isBatch) {
        const counts: Readonly<Record<string, number>>[] = [];
        const args: StrategyHandlerCall[] = [];
        exit = observeBoundaryExit(() =>
          engine.root.batch(() => {
            for (const [prefix, action] of operation.writes.entries()) {
              spies.begin();
              const publicationCount = outcomes.length;
              const occurrenceCount =
                readFieldNodeRuntime(engine.root).chainOccurrences?.length ?? 0;
              applyAction(engine.root, action);
              const reports =
                readFieldNodeRuntime(engine.root)
                  .chainOccurrences?.slice(occurrenceCount)
                  .flatMap((item) =>
                    item.kind === 'record' ? [item.record] : [],
                  ) ?? [];
              const actual = readEngineStrategy(
                engine.root,
                identities,
                interactionEpochs,
                readPublishedInteractionResets(
                  outcomes.slice(publicationCount),
                ),
                form.metadataPaths,
              );
              identities = actual.identities;
              interactionEpochs = actual.interactionEpochs;
              const expected = steps[prefix];
              const memberCounts = spies.read().handlers;
              const memberArguments = form.takeCalls?.() ?? [];
              counts.push(memberCounts);
              args.push(...memberArguments);
              const member =
                label +
                ' member ' +
                (prefix + 1) +
                ('kind' in action ? ' ' + action.kind : ' write') +
                ('path' in action ? ' ' + action.path : '');
              differences.push(
                ...compareStrategyObservations(
                  form.name,
                  member,
                  actual.observations,
                  expected.observations,
                ),
                ...compareHandlerCounts(
                  form.name,
                  member,
                  memberCounts,
                  expected.result,
                ),
                ...compareStrategyObservations(
                  form.name,
                  member,
                  new Map([
                    [
                      '',
                      {
                        deliveries: [
                          engine.deliveries.length,
                          engine.changes.length,
                          engine.reports.length,
                        ],
                        callArguments: memberArguments,
                        warnings: readEngineWarnings(reports),
                      },
                    ],
                  ]),
                  new Map([
                    [
                      '',
                      {
                        deliveries: [0, 0, 0],
                        callArguments: expected.callArguments,
                        warnings: expected.warnings,
                      },
                    ],
                  ]),
                ),
              );
              comparedCount++;
            }
            spies.begin();
          }),
        );
        onExit?.(label, exit);
        const closing = readClosingStrategyCalls(spies, form.takeCalls);
        differences.push(
          ...compareHandlerCounts(
            form.name,
            label,
            sumHandlerCounts([...counts, closing.counts]),
            final,
          ),
          ...compareStrategyObservations(
            form.name,
            label,
            new Map([['', { callArguments: [...args, ...closing.args] }]]),
            new Map([['', { callArguments }]]),
          ),
        );
      } else {
        spies.begin();
        exit = observeBoundaryExit(() => {
          if (index === 0)
            mountFieldNode(engine.root, undefined, undefined, {
              deferValidation: true,
            });
          else applyAction(engine.root, operation);
        });
        onExit?.(label, exit);
        differences.push(
          ...compareHandlerCounts(
            form.name,
            label,
            spies.read().handlers,
            final,
          ),
        );
        differences.push(
          ...compareStrategyObservations(
            form.name,
            label,
            new Map([['', { callArguments: form.takeCalls?.() ?? [] }]]),
            new Map([['', { callArguments: steps[0].callArguments }]]),
          ),
        );
      }
      const after = readEngineStrategy(
        engine.root,
        isBatch ? entryIdentities : identities,
        isBatch ? entryEpochs : interactionEpochs,
        readPublishedInteractionResets(outcomes),
        form.metadataPaths,
      );
      if (!isBatch) identities = after.identities;
      for (const [path, { node }] of after.paths) identities.set(node, path);
      interactionEpochs = after.interactionEpochs;
      differences.push(
        ...compareStrategyObservations(
          form.name,
          label,
          after.observations,
          delivered.observations,
        ),
      );
      const delivery = readStrategyDelivery(
        engine,
        before,
        after.paths,
        entry,
        final,
        steps,
        budget,
        !beforeDiagnostic &&
          !readEngineSettlement(engine.root).isDiagnostic,
        index === 0,
        'kind' in operation &&
          (operation.kind === 'load' || operation.kind === 'form-reset'),
      );
      const warnings = readEngineWarnings(engine.reports);
      const transport = readUnreportedExit(exit, delivery.engine.diagnostics);
      differences.push(
        ...compareStrategyObservations(
          form.name,
          label + ' delivery',
          new Map([['', { ...delivery.engine, warnings, transport }]]),
          new Map([
            [
              '',
              {
                ...delivery.reference,
                warnings: steps.flatMap((member) => member.warnings),
                transport: undefined,
              },
            ],
          ]),
        ),
      );
      comparedCount++;
    }
  } finally {
    spies.restore();
    capture.outcomes = undefined;
    for (const unwatch of engine.listeners.values()) unwatch();
  }
  return { referenceCount, comparedCount, differences };
}
