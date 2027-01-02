import { describe, expect, it } from 'vitest';

import {
  type FieldNode,
  FieldNodeEventType,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
  reloadFieldNodeForm,
  setContext,
  writeFieldNodeInput,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** `x` and `y` raise each other without end once `go` or the context starts them. */
const growing: AuthoredSchema = {
  type: 'object',
  properties: {
    go: { type: 'number' },
    x: {
      type: 'number',
      controls: { derived: '../go === 1 || @.go === 1 ? (../y ?? 0) + 1 : 0' },
    },
    y: { type: 'number', controls: { derived: '../x + 1' } },
    memo: { type: 'number' },
    broken: {
      type: 'number',
      controls: { derived: '../memo === 9 ? missing.name : 0' },
    },
    rows: { type: 'array', items: { type: 'number' } },
  },
};
const SETTLED = { go: 0, x: 0, y: 1, memo: 1, broken: 0, rows: [1] };

function build(defaultValue: unknown) {
  return buildFieldNodeTree({ jsonSchema: growing, defaultValue }) as FieldNode;
}
function mount(defaultValue: unknown) {
  const root = build(defaultValue);
  mountFieldNode(root);
  return root;
}
const budgetError = expect.objectContaining({
  code: FormErrorCode.BudgetExceeded,
});

describe('an input that spends a budget', () => {
  it('leaves the form and its nodes as they were and settles the next input from there', () => {
    const root = mount({ go: 0, memo: 1, rows: [1] });
    const before = {
      output: root.outputValue,
      source: root.source,
      children: root.children,
      rows: root.find('/rows'),
    };
    expect(() =>
      root.setValue({ go: 1, memo: 7, rows: [1, 2, 3] }, SetValueOption.Merge),
    ).toThrow(budgetError);
    expect(root.outputValue).toStrictEqual(SETTLED);
    expect([
      root.outputValue,
      root.source,
      root.children,
      root.find('/rows'),
    ]).toStrictEqual(Object.values(before));
    expect(root.outputValue).toBe(before.output);
    root.find('/memo')!.setValue(2 as never);
    expect(root.outputValue).toStrictEqual({ ...SETTLED, memo: 2 });
    expect(root.diagnostics.status).toBe('stable');
  });

  it('discards only the failed call of a batch and reports it once', () => {
    const root = mount({ go: 0, memo: 1, rows: [1] });
    // The batch throws the one failure at its end; a second report would arrive as a bundle.
    expect(() =>
      root.batch(() => {
        root.find('/memo')!.setValue(3 as never);
        root.find('/go')!.setValue(1 as never);
        expect(root.outputValue).toStrictEqual({ ...SETTLED, memo: 3 });
        root.find('/rows')!.setValue([4] as never);
      }),
    ).toThrow(budgetError);
    expect(root.outputValue).toStrictEqual({ ...SETTLED, memo: 3, rows: [4] });
  });

  it('reports the expressions that threw before the budget error', () => {
    const root = mount({ go: 0, memo: 1, rows: [1] });
    let thrown: any;
    try {
      root.setValue({ go: 1, memo: 9 }, SetValueOption.Merge);
    } catch (error) {
      thrown = error;
    }
    expect(
      thrown.details.errors.map(({ code }: { code: string }) => code),
    ).toStrictEqual([
      FormErrorCode.ExpressionThrew,
      FormErrorCode.BudgetExceeded,
    ]);
    expect(root.outputValue).toStrictEqual(SETTLED);
  });

  it('keeps the load data, the load baseline and the context of the last load that settled', () => {
    const root = mount({ go: 0, memo: 1, rows: [1] });
    expect(() => reloadFieldNodeForm(root, { go: 1, memo: 5 })).toThrow(
      budgetError,
    );
    expect(root.outputValue).toStrictEqual(SETTLED);
    expect([root.find('/memo')!.defaultValue, root.isDivergent]).toStrictEqual([
      1,
      false,
    ]);
    expect(() => setContext(root, { go: 1 })).toThrow(budgetError);
    expect(root.context).toStrictEqual({});
    setContext(root, { go: 2 });
    expect([root.outputValue, root.context]).toStrictEqual([
      SETTLED,
      { go: 2 },
    ]);
  });

  it.each([
    [
      'a write',
      (root: FieldNode) => root.setValue({ go: 0, memo: 1, rows: [1] }),
    ],
    [
      'a load',
      (root: FieldNode) =>
        reloadFieldNodeForm(root, { go: 0, memo: 1, rows: [1] }),
    ],
  ])(
    'mounts no values when the first load fails, and %s then starts the form',
    (_, start) => {
      const root = build({ go: 1, memo: 5 });
      expect(() => mountFieldNode(root)).toThrow(budgetError);
      expect([root.isActive, root.outputValue, root.children]).toStrictEqual([
        false,
        undefined,
        [],
      ]);
      start(root);
      expect([root.isActive, root.outputValue]).toStrictEqual([true, SETTLED]);
    },
  );

  it('shows the kept value again in the input that wrote the discarded one', () => {
    const root = mount({ go: 0, memo: 1, rows: [1] });
    const go = root.find('/go')!;
    let events = 0;
    go.subscribe(({ type }) => void (events |= type));
    expect(() => writeFieldNodeInput(go, 1 as never)).toThrow(budgetError);
    expect(go.value).toBe(0);
    expect(events & FieldNodeEventType.RequestRefresh).not.toBe(0);
  });
});
