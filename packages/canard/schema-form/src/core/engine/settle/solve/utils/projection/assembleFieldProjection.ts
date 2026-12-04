import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  BlueprintChildEntry,
  SchemaTypeName,
} from '../../../../blueprint';
import type { StaticChoices } from '../../../../types/staticChoices';
import type { ModelValue } from '../../../types/modelData';
import type { ModelObject } from '../../types/modelObject';
import { assembleArray } from './assembleArray';
import { assembleObject } from './assembleObject';
import { interpretValue } from './interpretValue';
import { indexLoadChildren } from './assembleFieldProjection/indexLoadChildren';
import { indexObjectRoutes } from './assembleFieldProjection/objectRoutes';
import type { ObjectRoutes } from './assembleFieldProjection/objectRoutes';
import type { ArrayReadings } from './assembleFieldProjection/readArrayContribution';
import type { ChildContribution } from './recipes/projectionRecipe';
import { projectValue } from './projectValue';
import { readVirtualTuples } from './readVirtualTuples';

/** The selected shape supplies only the inputs used to build its local reading. */
type AssemblyShape =
  | {
      /** A named branch. */
      readonly kind: 'object';
      /** Accepted named source, including retained extras. */
      readonly input: ModelObject | undefined;
      /** Declared entries after child bindings materialize their routes. */
      readonly readEntries: () => readonly BlueprintChildEntry[];
    }
  | {
      /** A positional branch. */
      readonly kind: 'array';
      /** Accepted positional source, including raw extras. */
      readonly input: readonly ModelValue[] | undefined;
      /** Retained extent independent of the requested source length. */
      readonly retainedCount: number;
    }
  | {
      /** A reading without an assembled branch. */
      readonly kind: 'value';
      /** Accepted own value before projection options. */
      readonly value: ModelValue;
    };

/** Output and ownership channels applied when the contributions have been determined. */
interface AssemblySettings {
  /** Shape supplied by selection and accepted source. */
  readonly shape: AssemblyShape;
  /** Coordinate index shared by compatible versions of a named branch. */
  readonly objectRoutes?: ObjectRoutes;
  /** Selected masks and object property order. */
  readonly choices: StaticChoices;
  /** Whether the selected occurrence publishes into its parent. */
  readonly isLive: boolean;
  /** Whether an empty root compound value survives omission. */
  readonly isRoot: boolean;
  /** Opaque occurrences hide public children while preserving latent ones. */
  readonly isOpaque: boolean;
  /** Whether to index direct children for load protection. */
  readonly indexesLoadChildren: boolean;
  /** Whether this branch assembles accepted children for a closing owner. */
  readonly composesClosure: boolean;
  /** Closure transfers the assembled branch; a retained terminal transfers its raw input. */
  readonly terminal?: {
    /** Selected transfer channel. */
    readonly kind: 'closing' | 'retained';
    /** Raw candidate before composition. */
    readonly raw: ModelValue;
    /** Types used to interpret the resulting terminal payload. */
    readonly types: readonly SchemaTypeName[];
  };
}

/**
 * Produce a fresh reading from ordered child contributions at either projection entry.
 * @param contributions - Ordered readings resolved before assembling this field
 * @param settings - Current ownership and output facts of the field
 * @returns Child views, local value, published output and optional terminal payload
 */
export function assembleFieldProjection(
  contributions: readonly ChildContribution[],
  settings: AssemblySettings,
) {
  const children = contributions.map(({ field }) => field);
  const { shape, choices, composesClosure, terminal } = settings;
  const entries = shape.kind === 'object' ? shape.readEntries() : EMPTY_ARRAY;
  const buildBranchValue = () =>
    shape.kind === 'object'
      ? assembleObject(
          entries,
          children,
          choices.propertyOrder,
          shape.input,
          composesClosure,
        )
      : shape.kind === 'array'
        ? assembleArray(
            shape.input,
            children,
            composesClosure,
            shape.retainedCount,
          )
        : shape.value;
  const terminalSource = terminal
    ? { value: terminal.kind === 'closing' ? buildBranchValue() : terminal.raw }
    : undefined;
  let projectedValue: { readonly value: ModelValue } | undefined;
  let projectedOutput: { readonly value: ModelValue } | undefined;
  const readValue = () => (
    projectedValue ??= {
      value: terminalSource && terminal
        ? interpretValue(terminalSource.value, terminal.types)
        : buildBranchValue(),
    }
  ).value;
  const loadChildren =
    settings.indexesLoadChildren && children.length
      ? indexLoadChildren(children)
      : undefined;
  const publicChildren = settings.isOpaque
    ? EMPTY_ARRAY
    : shape.kind === 'object'
      ? readVirtualTuples(children)
      : children;
  let array: ArrayReadings | undefined;
  if (shape.kind === 'array' && settings.isLive && !terminal && !choices.omitTrailingEmpty) {
    const positions = new Map<number, (typeof children)[number]>();
    for (const child of children) {
      const name = child.source.path.at(-1);
      if (typeof name === 'number') positions.set(name, child);
    }
    array = {
      minimumLength: Math.max(shape.input?.length ?? 0, shape.retainedCount),
      input: shape.input,
      positions,
    };
  }
  return {
    children,
    publicChildren,
    entries,
    terminalSource,
    array,
    object: shape.kind === 'object' && settings.isLive && !terminal
      ? {
          children,
          extras: shape.input,
          routes: settings.objectRoutes ??
            indexObjectRoutes(entries, children, choices.propertyOrder),
        }
      : undefined,
    get value() {
      return readValue();
    },
    get output() {
      return (
        projectedOutput ??= {
          value: settings.isLive ? projectValue(readValue(), choices, settings.isRoot) : undefined,
        }
      ).value;
    },
    loadChildren,
  };
}
