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
import { indexLoadChildren } from './projectField/indexLoadChildren';
import type { ChildContribution } from './projectField/projectionRecipe';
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
 * @param positions - Authored child bindings or the previous generation's contributions
 * @param project - Resolve one position against the current registers, reusing proven contributions
 * @param settings - Current ownership and output facts of the field
 * @returns Child contributions, local value, published output and optional terminal payload
 */
export function assembleFieldProjection<Position>(
  positions: readonly Position[],
  project: (position: Position) => ChildContribution,
  settings: AssemblySettings,
) {
  const contributions = positions.map(project);
  const children = contributions.map(({ field }) => field);
  const { shape, choices, composesClosure, terminal } = settings;
  const entries = shape.kind === 'object' ? shape.readEntries() : EMPTY_ARRAY;
  const branchValue =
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
    ? { value: terminal.kind === 'closing' ? branchValue : terminal.raw }
    : undefined;
  const value =
    terminalSource && terminal
      ? interpretValue(terminalSource.value, terminal.types)
      : branchValue;
  const output = settings.isLive
    ? projectValue(value, choices, settings.isRoot)
    : undefined;
  const loadChildren =
    settings.indexesLoadChildren && children.length
      ? indexLoadChildren(children)
      : undefined;
  const publicChildren = settings.isOpaque
    ? EMPTY_ARRAY
    : shape.kind === 'object'
      ? readVirtualTuples(children)
      : children;
  return {
    contributions,
    children,
    publicChildren,
    entries,
    terminalSource,
    value,
    output,
    loadChildren,
  };
}
