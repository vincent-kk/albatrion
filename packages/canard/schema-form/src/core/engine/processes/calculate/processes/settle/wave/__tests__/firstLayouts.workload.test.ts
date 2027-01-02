import { resolve } from 'node:path';

import { expect, it, vi } from 'vitest';

import { applyAnswerStep } from '@/schema-form/core/engine/__tests__/fixtures/applyAnswerStep';
import { applyAndSettle } from '@/schema-form/core/engine/__tests__/fixtures/model-answers/applyAndSettle';
import { discardInput } from '@/schema-form/core/engine/__tests__/fixtures/model-answers/discardInput';
import { readModelAnswers } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';
import { mountFieldNode } from '@/schema-form/core/surface';

import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../../structures/graph/types/selection';
import type { State } from '../../../../structures/state/types/state';
import type { Layout } from '../utils/entry/firstReading/listFirstLayout';

/** The declarations each address shows a field of, in authored order. */
type DeclaredLayout = Readonly<Record<string, readonly string[]>>;

const seen = vi.hoisted(() => ({
  layouts: [] as Readonly<Record<string, readonly string[]>>[],
}));

vi.mock('../utils/entry/showFirstLayout', async (importOriginal) => {
  const { showFirstLayout } =
    await importOriginal<typeof import('../utils/entry/showFirstLayout')>();
  return {
    showFirstLayout: (state: State, layout: Layout): void => {
      showFirstLayout(state, layout);
      seen.layouts.push(readDeclaredLayout(state));
    },
  };
});

/** Stands for the declaration of an address that has one: the engine selects nothing there and names nothing. */
const ONLY = 'the only declaration';

/** Spell the address of a field as the model does. */
function spellAddress(state: State, id: number): string {
  const parent = state.parent[id]!;
  if (parent < 0) return '#';
  const step =
    state.kind[parent] === ARRAY
      ? state.pos[state.slot[id]!]
      : state.template[id]!.key[state.local[id]!];
  return spellAddress(state, parent) + '/' + step;
}

/** Read which declarations the conditions of the open step see at every address. */
function readDeclaredLayout(state: State): DeclaredLayout {
  const layout: Record<string, readonly string[]> = {};
  const { live, solved } = state.snapshot;
  for (const [id, isLive] of live.entries()) {
    if (!isLive || state.kind[id]! > ARRAY) continue;
    const plan = state.selectionAt[id];
    const decided = plan && solved[state.instanceMap[id]![plan.occurrence]!];
    const facts = (decided ?? plan?.initial) as SelectedFacts | undefined;
    // A declaration that states no type stands in the node of each type, and is listed for each.
    layout[spellAddress(state, id)] = facts
      ? [...new Set(facts.selections.map(({ schemaPath }) => schemaPath))]
      : [ONLY];
  }
  return layout;
}

const TABLE = resolve(
  __dirname,
  '../../../../../../../../../tools/model-scenes/first-layouts.jsonl',
);

/** The forms left out, those compared and the addresses the model shows in them. */
const COUNTS = {
  unconditional: 103,
  refused: 84,
  forms: 2304,
  addresses: 19_482,
};

it('shows the rows an input brings through the declarations the model reads them with', () => {
  const different: string[] = [];
  // What the check leaves out is pinned too, or it could come to compare nothing.
  const counts = { unconditional: 0, refused: 0, forms: 0, addresses: 0 };
  for (const answer of readModelAnswers(TABLE)) {
    // A form without conditions has nothing that reads the first layout.
    if (!JSON.stringify(answer.schema).includes('"active"')) {
      counts.unconditional++;
      continue;
    }
    const { layout } = answer as unknown as { layout: DeclaredLayout };
    const root = openAnswerForm(answer);
    // A form the engine does not serve yet has no layout to compare.
    if (typeof root === 'string') {
      counts.refused++;
      continue;
    }
    counts.forms++;
    counts.addresses += Object.keys(layout).length;
    applyAndSettle(() => mountFieldNode(root));
    seen.layouts.length = 0;
    const give = answer.discarded?.length ? discardInput : applyAndSettle;
    give(() => applyAnswerStep(root, structuredClone(answer.steps[0]!)));
    const shown = seen.layouts[0] ?? {};
    for (const address of new Set([...Object.keys(layout), ...Object.keys(shown)])) {
      const given = shown[address]?.join(' ');
      const isOnly = given === ONLY && layout[address]?.length === 1;
      const wanted = isOnly ? ONLY : layout[address]?.join(' ');
      if (wanted !== given)
        different.push([answer.name, address, wanted ?? 'nothing', '->', given ?? 'nothing'].join(' '));
    }
  }
  expect(different).toEqual([]);
  expect(counts).toEqual(COUNTS);
});
