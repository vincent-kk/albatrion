import { generateArrayForm } from './generateArrayForm';
import { generateGateOverlays } from './generateGateOverlays';
import { generateOpaqueObjectForm } from './generateOpaqueObjectForm';
import { permutation } from './permutation';
import type { Operation, Schema, Write } from './types';

/** One generated operation and any required fallback evidence. */
interface GeneratedOperation {
  /** Operation submitted to the reference. */
  operation: Operation;
  /** Budget phase deliberately reached by this generated input. */
  budget?: 'inject' | 'solve';
  /** Effective caller inputs that must survive its error. */
  keep?: Write[];
}

/** Generated input with no dependencies on the reference implementation. */
interface State {
  /** Pure authored schema. */
  schema: Schema;
  /** A load followed by writes and array edits. */
  operations: GeneratedOperation[];
  /** Structural mechanisms authored in this form. */
  features: string[];
}

/**
 * Generate a bounded form with independently varied declarations, topology and operations.
 * @param seed - Controls authored facets, structure, policy and caller inputs.
 * @param gateInjectionTarget - Gate the overlapping writers' target by the existing mode.
 * @returns Schema and workload for permutation and termination checks.
 */
export function generateForm(seed: number, gateInjectionTarget = false): State {
  if (seed >= 360) return generateOpaqueObjectForm(seed);
  if (seed >= 300) return generateArrayForm(seed);
  let random = Math.imul(seed + 1, 0x9e3779b9) >>> 0;
  /**
   * Draw a reproducible integer using mixed high bits.
   * @param maximum - Exclusive upper bound.
   * @returns A nonnegative integer below that bound.
   */
  function next(maximum: number): number {
    random ^= random << 13;
    random ^= random >>> 17;
    random ^= random << 5;
    return Math.floor(((random >>> 0) / 0x100000000) * maximum);
  }

  const shuffle = permutation(seed + 71);
  const names = Array.from({ length: 2 + next(4) }, (_, index) => 'f' + index);
  const { allOf, features } = generateGateOverlays(names, next);
  const properties: Record<string, Schema> = {
    input: { type: 'number', default: 1 },
    mode: { type: 'boolean', default: false },
    selector: { type: 'number', default: 1 },
    checkpoint: { type: ['number', 'string'] },
    ...Object.fromEntries(
      names.map((name) => [
        name,
        {
          type: ['number', 'string'],
          ...(next(2) ? { default: next(10) } : {}),
        },
      ]),
    ),
  };
  const load: Record<string, unknown> = {
    input: next(10),
    mode: next(2) === 1,
    [names[next(names.length)]]: String(next(10) + 20),
  };
  const operations: GeneratedOperation[] = [];
  const chainDepth = next(7);
  let predecessor = 'input';
  for (let index = 0; index < chainDepth; index++) {
    const key = 'd' + index;
    properties[key] = {
      type: 'number',
      controls: {
        derived: 'Number(../' + predecessor + ' ?? 0) + ' + (next(5) + 1),
      },
    };
    predecessor = key;
  }
  if (chainDepth > 1) features.push('derived chain');
  let hasDerivedObject = false;
  if (next(100) < 70) {
    hasDerivedObject = true;
    features.push('derived object and child');
    properties.box = {
      type: ['object', 'null'],
      properties: {
        child: {
          type: 'number',
          controls: { derived: 'Number(../../input ?? 0) * 3' },
        },
        // Leave some boxes without fills that could repair a missed first Solve.
        ...(seed % 2 === 0
          ? { label: { type: 'string', default: 'box' } }
          : {}),
      },
      controls: { derived: '({child: ../input})' },
    };
    load.box = null;
  }
  if (next(100) < 58) {
    features.push('gated derived');
    properties.gated = {
      type: 'number',
      controls: {
        active: '../mode === true',
        derived: 'Number(../' + predecessor + ' ?? 0) * 2',
      },
    };
  } else if (features.includes('gate derived')) features.push('gated derived');

  if (next(100) < 61) {
    features.push('overlapping leaf and ancestor writes');
    properties.one = {
      type: 'number',
      controls: {
        injectTo: 'v => ({ "../target": { leaf: Number(v ?? 0) + 1 } })',
      },
    };
    properties.two = {
      type: 'number',
      controls: {
        injectTo: 'v => ({ "../target/leaf": Number(v ?? 0) + 10 })',
      },
    };
    properties.target = {
      properties: {
        leaf: gateInjectionTarget
          ? { type: 'number', controls: { active: '../../mode === true' } }
          : { type: 'number' },
      },
    };
    load.one = next(9) + 1;
    load.two = next(9) + 1;
    operations.push({
      operation: {
        kind: 'batch',
        writes: [
          { path: '/one', value: 11 },
          { path: '/two', value: 12 },
        ],
      },
    });
  }
  if (next(100) < 65) {
    features.push('array item rules');
    properties.rows = {
      items: {
        properties: {
          v: {
            type: ['number', 'string'],
            controls: { injectTo: 'v => ({ "../../../checkpoint": v ?? 0 })' },
          },
          computed: {
            type: 'number',
            controls: { derived: 'Number(../../../input ?? 0) + ' + next(5) },
          },
          note: {
            type: 'string',
            default: 'new',
            controls: { active: '../../../mode === false' },
          },
        },
      },
    };
    load.rows = Array.from({ length: 1 + next(3) }, () => ({ v: next(20) }));
    operations.push(
      { operation: { kind: 'push', path: '/rows', value: { v: next(20) } } },
      {
        operation: next(2)
          ? { kind: 'insert', path: '/rows', index: 0, value: { v: seed } }
          : { kind: 'remove', path: '/rows', index: 0 },
      },
    );
  }
  if (next(100) < 12) {
    features.push('multi-member gate loop');
    properties.mutualA = {
      type: 'string',
      controls: { active: '../mutualB === undefined' },
    };
    properties.mutualB = {
      type: 'string',
      controls: { active: '../mutualA === undefined' },
    };
    load.mutualA = 'A';
    load.mutualB = 'B';
  }
  if (next(100) < 11) {
    features.push('multi-member derived loop');
    properties.copyA = { type: 'number', controls: { derived: '../copyB' } };
    properties.copyB = { type: 'number', controls: { derived: '../copyA' } };
    load.copyA = next(9) + 1;
    load.copyB = -next(9) - 1;
  }
  const injectionBudget = seed % 27 === 0;
  if (injectionBudget) {
    features.push('injection budget');
    properties.spin = {
      type: 'number',
      controls: {
        injectTo: 'v => typeof v === "number" ? ({"../spin": 1 - v}) : ({})',
      },
    };
    operations.push({
      operation: { path: '/spin', value: 0 },
      budget: 'inject',
      keep: [{ path: '/spin', value: 0 }],
    });
  }
  if (seed % 25 === 0) {
    features.push('Solve budget');
    properties.budgetInput = { type: ['string', 'number'] };
    properties.budgetCopy = {
      type: ['string', 'number'],
      controls: { derived: '../budgetInput' },
    };
    allOf.push({
      controls: { active: './budgetCopy === "42"' },
      properties: { budgetInput: { type: 'number' } },
    });
    operations.push({
      operation: { path: '/budgetInput', value: '42' },
      budget: 'solve',
      keep: [{ path: '/budgetInput', value: '42' }],
    });
  }

  const write: Write = {
    path: '/' + names[next(names.length)],
    value: String(next(20) + 20),
  };
  return {
    schema: {
      type: 'object',
      properties: Object.fromEntries(shuffle(Object.entries(properties))),
      allOf: shuffle(allOf),
    },
    features,
    operations: [
      { operation: { kind: 'load', value: load } },
      ...(hasDerivedObject
        ? [
            {
              operation: {
                path: '',
                value: { ...load, input: next(8) + 20 },
              },
            },
          ]
        : []),
      { operation: { path: '/input', value: next(8) + 11 } },
      {
        operation: {
          kind: 'batch',
          writes: [{ path: '/mode', value: !load.mode }, write],
        },
      },
      ...operations,
    ],
  };
}
