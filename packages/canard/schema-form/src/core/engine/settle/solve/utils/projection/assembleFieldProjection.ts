import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  BlueprintChildEntry,
  SchemaTypeName,
} from '../../../../blueprint';
import type { StaticChoices } from '../../../../types/staticChoices';
import type { ModelValue } from '../../../types/modelData';
import type { FieldPath } from '../../../types/address';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';
import { capturePublicationChildren } from './publication/capturePublicationChildren';
import { rememberCompoundValue } from './compoundValue/rememberCompoundValue';
import { assembleArray } from './assembleArray';
import { assembleObject } from './assembleObject';
import { interpretValue } from './interpretValue';
import type { LoadRoutes } from './assembleFieldProjection/indexLoadChildren';
import { createLoadRoutes } from './assembleFieldProjection/createLoadRoutes';
import { indexArrayRoutes } from './assembleFieldProjection/indexArrayRoutes';
import type { ArrayRoutes } from './assembleFieldProjection/indexArrayRoutes';
import { indexObjectRoutes } from './assembleFieldProjection/objectRoutes';
import type { ObjectRoutes } from './assembleFieldProjection/objectRoutes';
import type { ArrayReadings } from './assembleFieldProjection/readArrayContribution';
import { readPublicChild } from './assembleFieldProjection/readPublicChild';
import { ChildFrontier } from './discovery/childFrontier';
import type { OrderedContributions } from './recipes/OrderedContributions';
import { PageContributions } from './recipes/PageContributions';
import { readOccupiedChild } from './recipes/readOccupiedChild';
import { reachedChildOrdinals } from './recipes/reachedChildOrdinals';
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
      readonly entries: readonly BlueprintChildEntry[];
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
  /** Stable numeric routes when a retained positional layout is repaired. */
  readonly arrayRoutes?: ArrayRoutes;
  /** Stable protection addresses from the preceding version of this branch. */
  readonly loadRoutes?: LoadRoutes;
  /** Supply a fresh reading of an otherwise unchanged child of this version. */
  readonly readVersionChild?: (field: ProjectedField) => ProjectedField;
  /** Selected masks and object property order. */
  readonly choices: StaticChoices;
  /** Whether the selected occurrence publishes into its parent. */
  readonly isLive: boolean;
  /** Pointer of the assembled field, empty for the root. */
  readonly pointer: string;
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
  contributions: OrderedContributions,
  settings: AssemblySettings,
) {
  const readChild = settings.readVersionChild ?? ((field: ProjectedField) => field);
  let children: readonly ProjectedField[] | undefined;
  const readChildren = () => (children ??=
    contributions.length ? Array.from(contributions.fields(), readChild) : EMPTY_ARRAY
  );
  const { shape, choices, composesClosure, terminal } = settings;
  const entries = shape.kind === 'object' ? shape.entries : EMPTY_ARRAY;
  const buildObjectValue = (input: ModelObject | undefined) => {
    const observes = capturePublicationChildren();
    const contributions = hasVirtualTuple && !settings.isOpaque ? readPublicChildren() : readChildren();
    return observes.finish(assembleObject(
      entries,
      contributions,
      choices.propertyOrder,
      input,
      composesClosure,
      observes.record,
    ));
  };
  const buildBranchValue = () =>
    shape.kind === 'object'
      ? buildObjectValue(shape.input)
      : shape.kind === 'array'
        ? assembleArray(
            shape.input,
            readChildren(),
            composesClosure,
            shape.retainedCount,
          )
        : shape.value;
  const childAt = (ordinal: number) => {
    const field = contributions.at(ordinal)?.field;
    return field && readChild(field);
  };
  const loadRoutes =
    settings.indexesLoadChildren && contributions.length
      ? settings.loadRoutes ?? createLoadRoutes(contributions)
      : undefined;
  const loadChildren = loadRoutes && {
    keys: () => loadRoutes.keys(),
    get(token: FieldPath[number]) {
      const ordinal = loadRoutes.get(token);
      return ordinal === undefined ? undefined : childAt(ordinal);
    },
  };
  const hasVirtualTuple = shape.kind === 'object' && contributions.has(ChildFrontier.VirtualTuple);
  let publicChildren: ReturnType<typeof readChildren> | undefined;
  const arrayRoutes = shape.kind === 'array'
    ? settings.arrayRoutes ?? indexArrayRoutes(contributions, settings.pointer)
    : undefined;
  let objectRoutes = settings.objectRoutes;
  const object = shape.kind === 'object' && settings.isLive && !terminal
    ? {
        childAt,
        extras: shape.input,
        get routes() {
          return (objectRoutes ??= indexObjectRoutes(
            entries,
            contributions.fields(),
            choices.propertyOrder,
            settings.pointer,
          ));
        },
      }
    : undefined;
  let readTuple: ReturnType<typeof readPublicChild> | undefined;
  const publicChildAt = hasVirtualTuple && object
    ? (ordinal: number) =>
        (readTuple ??= readPublicChild(childAt, object.routes))(ordinal)
    : childAt;
  const readPublicChildren = () => publicChildren ??= settings.isOpaque
    ? EMPTY_ARRAY
    : hasVirtualTuple
      ? object
        ? readChildren().map((child, ordinal) => publicChildAt(ordinal) ?? child)
        : readVirtualTuples(readChildren())
      : readChildren();
  const terminalSource = terminal
    ? { value: terminal.kind === 'closing' ? buildBranchValue() : terminal.raw }
    : undefined;
  let projectedValue: { readonly value: ModelValue } | undefined;
  let projectedOutput: { readonly value: ModelValue } | undefined;
  const readValue = () => (
    projectedValue ??= {
      value: rememberCompoundValue(terminalSource && terminal
        ? interpretValue(terminalSource.value, terminal.types)
        : buildBranchValue()),
    }
  ).value;
  let array: ArrayReadings | undefined;
  if (shape.kind === 'array' && settings.isLive && !terminal && !choices.omitTrailingEmpty) {
    array = {
      minimumLength: Math.max(shape.input?.length ?? 0, shape.retainedCount),
      input: shape.input,
      projectedChild(position) {
        const ordinal = arrayRoutes?.positions.get(position);
        return ordinal === undefined ? undefined : childAt(ordinal);
      },
    };
  }
  const directChildren = !settings.isOpaque && (!hasVirtualTuple || object) && (object || arrayRoutes)
    ? {
        childAt: publicChildAt,
        get pointerPositions() {
          return (object?.routes ?? arrayRoutes)?.pointerPositions;
        },
      }
    : undefined;
  if (directChildren)
    reachedChildOrdinals.set(directChildren, {
      length: contributions.length,
      ordinals: contributions instanceof PageContributions ? contributions.publicationOrdinals : EMPTY_ARRAY,
    });
  if (directChildren)
    readOccupiedChild.set(directChildren, (ordinal) => {
      const observed = publicChildren ?? (!hasVirtualTuple ? children : undefined);
      return observed?.length === contributions.length ? observed[ordinal] : publicChildAt(ordinal);
    });
  return {
    get children() {
      return readChildren();
    },
    get publicChildren() {
      return readPublicChildren();
    },
    frontier: settings.isOpaque ? undefined : contributions,
    readVersionChild: settings.readVersionChild,
    directChildren,
    entries,
    terminalSource,
    array,
    arrayRoutes,
    object,
    get value() {
      return readValue();
    },
    get output() {
      return (
        projectedOutput ??= {
          value: settings.isLive
            ? rememberCompoundValue(projectValue(readValue(), choices, settings.pointer === ''))
            : undefined,
        }
      ).value;
    },
    loadChildren,
    loadRoutes,
  };
}
