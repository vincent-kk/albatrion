import type {
  AlternativeGroup,
  ContainerKind,
} from '../../../../../../../structures/blueprint';

/**
 * Tell whether the open alternatives of a declaration take no container: a `oneOf` or `anyOf` of which every branch without a condition
 * states types without it, by itself or by alternatives of its own.
 * @param groups - The alternatives; what a condition brings into a branch only narrows it.
 * @param container - The container.
 */
export const closesContainer = (
  groups: readonly AlternativeGroup[] | undefined,
  container: ContainerKind,
): boolean =>
  groups?.some(
    (group) =>
      group.length > 0 &&
      group.every(
        ({ types, groups: inner }) =>
          (types !== undefined && !types.includes(container)) ||
          closesContainer(inner, container),
      ),
  ) === true;
