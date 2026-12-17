import type { Fn, Nullable } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../../structures/record';
import { FALSE_SCHEMA_KEYWORD } from '../../../constants/schemaRouting';
import type { ValidationIssue } from '../../../types/issue';
import {
  type ValidationIssueDestination,
  walkValidationIssuePath,
} from '../walkValidationIssuePath';

/**
 * Create the reader that finds the node an issue is shown at, for one routing pass.
 * @param root - Live form root the data paths start from
 * @returns A reader that walks each data path once, and once more for `false` schema issues, which may name a missing child
 */
export const createIssueDestinationReader = <
  Self extends FieldNodeRecord<Self>,
>(
  root: Self,
): Fn<[issue: ValidationIssue], Nullable<ValidationIssueDestination<Self>>> => {
  const nodesByPath = new Map<
    string,
    ValidationIssueDestination<Self> | null
  >();
  let falseSchemaNodesByPath: typeof nodesByPath | undefined;
  return (issue) => {
    const path = issue.dataPath;
    const includeMissingFinalChild =
      issue.keyword === FALSE_SCHEMA_KEYWORD && issue.rejectedKey === undefined;
    const destinations = includeMissingFinalChild
      ? (falseSchemaNodesByPath ??= new Map())
      : nodesByPath;
    let destination = destinations.get(path);
    if (destination === undefined) {
      destination = walkValidationIssuePath(
        root,
        path,
        includeMissingFinalChild,
      );
      destinations.set(path, destination);
    }
    return destination;
  };
};
