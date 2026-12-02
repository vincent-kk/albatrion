import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type {
  Field,
  Lineage,
} from '../../../../__tests__/step-reference/types';
import { indexReferenceDeclarations } from '../../../__tests__/fixtures/indexReferenceDeclarations';
import type { LineageCounts, SolveInput } from '../../../types/solve';
import type { FieldSource, LoadProtection } from '../../../types/sourceState';
import {
  CYCLIC_INPUT,
  copyCallerInput,
} from '../../../utils/writes/copyCallerInput';
import { collectSuppliedPaths } from './collectSuppliedPaths';
import type { FirstSolveFacts } from './firstSolveFacts';
import { readInstalledPath } from './readInstalledPath';
import { readReferenceDefaultAnchors } from './readReferenceDefaultAnchors';

/**
 * Transfer operation metadata captured independently from the reference's selected result.
 * @param before - Reference slots before solving, including their inherited lineage
 * @param sources - The same slots addressed by the new solver
 * @param facts - Effective writes and load scope from the native reference operation
 * @returns The remaining operation inputs required by the pure solver
 */
export const bindFirstSolveFacts = (
  before: Field[],
  sources: ReadonlyMap<string, FieldSource>,
  facts: FirstSolveFacts,
): Pick<
  SolveInput,
  'invalidatedAncestors' | 'provenance' | 'lineage' | 'load'
> => {
  const bound = new Map(
    [...sources.values()].map((source) => [
      source.path.reduce<string>(appendSegment, ''),
      source,
    ]),
  );
  const authored = indexReferenceDeclarations(before);
  const scope = facts.loadInitial;
  const scopes = scope
    ? before.filter(
        ({ path, parent }) =>
          scope.covers(path) && (!parent || !scope.covers(parent.path)),
      )
    : [];
  const path = (pointer: string) => readInstalledPath(bound, pointer);
  const defaults = facts.initialDefaults?.length
    ? readReferenceDefaultAnchors(
        facts,
        scopes.map(({ path }) => path),
        path,
      )
    : undefined;
  const bindLineage = (lineage: Lineage): LineageCounts =>
    new Map(
      [...lineage].map(([order, count]) => [
        authored.get(order) ?? String(order),
        count,
      ]),
    );
  return {
    invalidatedAncestors: [...facts.whole].map(path),
    provenance: facts.writes.map(
      ({ path: pointer, value, merge, lineage }, writeOrdinal) => {
        const copied = copyCallerInput(value);
        return {
          path: path(pointer),
          writeOrdinal,
          suppliedValue: copied === CYCLIC_INPUT ? undefined : copied,
          mode: merge ? 'merge' : 'replace',
          suppliedPaths: collectSuppliedPaths(path(pointer), value),
          inheritedCounts: bindLineage(lineage),
        };
      },
    ),
    lineage: new Map(
      before.flatMap(({ slot }) =>
        slot.lineage.size ? [[slot.instance, bindLineage(slot.lineage)]] : [],
      ),
    ),
    load: scope
      ? {
          scopes: scopes.map(({ path: pointer }) => path(pointer)),
          defaults: defaults?.defaults,
          anchors: [
            ...scopes.flatMap<LoadProtection['anchors'][number]>(
              ({ path: pointer }) => {
                const source = bound.get(pointer);
                if (!source) return [];
                const value = copyCallerInput(scope.read(pointer));
                if (value === CYCLIC_INPUT) return [];
                return [
                  {
                    source: {
                      slot: source.slot,
                      path: source.path,
                      template: source.template,
                      value,
                    },
                    origin: { kind: 'input' },
                  },
                ];
              },
            ),
            ...(defaults?.anchors ?? []),
          ],
        }
      : undefined,
  };
};
