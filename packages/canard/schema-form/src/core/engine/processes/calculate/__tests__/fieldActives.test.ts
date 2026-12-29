import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { blueprint } from '../../compile';
import type { CompileUnit } from '../processes/prepare/types/compileUnit';
import { buildGraphInput } from '../processes/prepare/utils/buildGraphInput';
import { addOccurrence } from '../processes/prepare/utils/compileGraph/utils/addOccurrence';
import { bindConjunctionGate } from '../processes/prepare/utils/compileGraph/utils/compileSelectionField/bindConjunctionGate';
import { createGraph } from '../processes/prepare/utils/compileGraph/utils/createGraph';
import { LEAF } from '../structures/graph/constants/occurrenceKinds';
import type {
  FieldCondition,
  GateCoordinate,
  SelectionPlan,
} from '../structures/graph/types/selection';

/** List what each contribution of the property `p` waits for: guards by address, field conditions with their owner's. */
const describeGates = (schema: BlueprintSchema) =>
  buildGraphInput(blueprint(schema))
    .root.layout()
    .properties.filter(({ name }) => name === 'p')
    .flatMap(({ contributions }) => contributions)
    .filter(({ host }) => host.climbSteps === 0)
    .map(({ gates }) =>
      gates.map(({ schemaPath, decidesField }) =>
        decidesField
          ? {
              field: schemaPath,
              appliesWhen: decidesField.appliesWhen.map(
                (owner) => owner.schemaPath,
              ),
            }
          : schemaPath,
      ),
    );

const number = { type: 'number' } as const;

describe('the conditions a field collects', () => {
  it('counts the active of the target and of the place that refers to it', () => {
    const use = { field: '#/properties/p/controls/active', appliesWhen: [] };
    const target = { field: '#/$defs/t/controls/active', appliesWhen: [] };
    // Each declaration collects every condition of the reference chain once.
    expect(
      describeGates({
        type: 'object',
        $defs: { t: { ...number, controls: { active: '../a === 1' } } },
        properties: {
          a: number,
          p: { $ref: '#/$defs/t', controls: { active: '../a === 2' } },
        },
      }),
    ).toEqual([
      [use, target],
      [use, target],
    ]);
  });

  it('separates the guard of a fragment from the active of the property it declares', () => {
    expect(
      describeGates({
        type: 'object',
        properties: { a: number },
        allOf: [
          {
            controls: { active: './a === 1' },
            properties: {
              p: {
                ...number,
                controls: { active: '../a === 2' },
                allOf: [{ controls: { active: '../a === 3' }, minimum: 1 }],
              },
            },
          },
        ],
      }),
    ).toEqual([
      [
        '#/allOf/0/controls/active',
        {
          field: '#/allOf/0/properties/p/controls/active',
          appliesWhen: [],
        },
      ],
      [
        '#/allOf/0/controls/active',
        {
          field: '#/allOf/0/properties/p/controls/active',
          appliesWhen: [],
        },
        '#/allOf/0/properties/p/allOf/0/controls/active',
      ],
    ]);
  });

  it('counts an entry of the parent controls.fields', () => {
    expect(
      describeGates({
        type: 'object',
        properties: {
          a: number,
          p: { ...number, controls: { active: '../a === 1' } },
        },
        controls: {
          fields: [{ targets: ['p'], controls: { active: './a === 2' } }],
        },
      }),
    ).toEqual([
      [
        {
          field: '#/controls/fields/0/controls/active',
          appliesWhen: [],
        },
        { field: '#/properties/p/controls/active', appliesWhen: [] },
      ],
    ]);
  });
});

describe('one definition as the field and as a piece of the field', () => {
  const $defs = { t: { ...number, controls: { active: '../a === 1' } } };
  const shared = '#/$defs/t/controls/active';
  const own = { field: shared, appliesWhen: [] };
  const entry = { field: '#/controls/fields/0/controls/active', appliesWhen: [] };
  it('takes its condition for that of the field only where it declares the field', () => {
    expect(
      describeGates({
        type: 'object',
        $defs,
        properties: { a: number, p: { ...number, allOf: [{ $ref: '#/$defs/t' }] } },
        allOf: [{ controls: { active: './a === 2' }, properties: { p: { $ref: '#/$defs/t' } } }],
        controls: { fields: [{ targets: ['p'], controls: { active: './a === 3' } }] },
      }),
    ).toEqual([
      [entry],
      [entry, shared],
      [entry, shared],
      ['#/allOf/0/controls/active', entry, own],
      ['#/allOf/0/controls/active', entry, own],
    ]);
  });
});

describe('the conditions a fields entry gives', () => {
  it('leaves a guard whose address reads like a fields entry to its fragment', () => {
    expect(
      describeGates({
        type: 'object',
        $defs: {
          controls: {
            fields: [
              {
                controls: { active: './a === 1' },
                properties: { p: { ...number, minimum: 1 } },
              },
            ],
          },
        },
        properties: { a: number, p: number },
        allOf: [{ $ref: '#/$defs/controls/fields/0' }],
      } as unknown as BlueprintSchema),
    ).toEqual([
      [],
      ['#/$defs/controls/fields/0/controls/active'],
    ]);
  });

  it('makes no entry whose owner can be off a prerequisite of the field\'s own active', () => {
    const [own] = buildGraphInput(
      blueprint({
        type: 'object',
        properties: {
          a: number,
          o: {
            type: 'object',
            properties: {
              p: { ...number, controls: { active: '../../a === 3' } },
            },
          },
        },
        allOf: [
          {
            controls: { active: './a === 1' },
            properties: {
              o: {
                controls: {
                  fields: [
                    { targets: ['p'], controls: { active: '../a === 2' } },
                  ],
                },
              },
            },
          },
        ],
      }),
    )
      .root.layout()
      .properties.find(({ name }) => name === 'o')!
      .layout()
      .properties.find(({ name }) => name === 'p')!.contributions;
    expect(
      own.gates.map(({ schemaPath, prerequisites }) => [
        schemaPath,
        prerequisites.map((gate) => gate.schemaPath),
      ]),
    ).toEqual([
      [
        '#/allOf/0/properties/o/controls/fields/0/controls/active',
        ['#/allOf/0/controls/active'],
      ],
      ['#/properties/o/properties/p/controls/active', []],
    ]);
  });
});

describe('the conjunction of the conditions', () => {
  const at = (occurrence: number, negated = false): GateCoordinate => ({
    occurrence,
    negated,
  });
  /** Bind the contributions of a one-field graph and return its decision over the given reads. */
  const bindDecision = (
    ...contributions: {
      guards: GateCoordinate[];
      conditions: FieldCondition[];
    }[]
  ) => {
    const graph = createGraph();
    addOccurrence(graph, LEAF, '/p', 'p', -1, 0);
    const unit = { graph, holders: [] } as unknown as CompileUnit;
    bindConjunctionGate(unit, {
      twins: [0],
      contributions,
    } as unknown as SelectionPlan);
    return {
      graph,
      decide: (reads: Record<number, boolean | undefined>) =>
        graph.formula.at(-1)!(graph.reads.at(-1)!.map((read) => reads[read])),
    };
  };

  it('counts a condition only while its contribution and the owner of its entry apply', () => {
    const { decide } = bindDecision(
      { guards: [], conditions: [{ gate: at(10), appliesWhen: [at(11)] }] },
      {
        guards: [at(12, true)],
        conditions: [{ gate: at(13), appliesWhen: [] }],
      },
    );
    expect(decide({ 11: undefined, 12: true })).toBe(true);
    expect(decide({ 10: false, 11: true, 12: true })).toBe(false);
    expect(decide({ 10: true, 11: true, 12: false })).toBe(false);
    expect(decide({ 10: true, 11: true, 12: false, 13: true })).toBe(true);
  });

  it('adds no gate to a field without conditions', () => {
    expect(bindDecision({ guards: [at(9)], conditions: [] }).graph.count).toBe(
      1,
    );
  });
});
