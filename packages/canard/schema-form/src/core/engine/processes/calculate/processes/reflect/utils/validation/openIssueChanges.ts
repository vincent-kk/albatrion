import type { FieldNodeRuntime } from '../../../../../../structures/record';

/** What the next delivery compares the shown issues with. */
type Changes<Self> = NonNullable<FieldNodeRuntime<Self>['issueChanges']>;

/**
 * Read what became of the shown issues since the last delivery. The first change after a delivery starts it.
 * @param runtime - The root's runtime, which keeps it until the delivery.
 */
export function openIssueChanges<Self>(runtime: Pick<FieldNodeRuntime<Self>, 'issueChanges' | 'globalErrors'>): Changes<Self> {
  return (runtime.issueChanges ??= {
    isReshaped: false,
    resizedNodes: new Set(),
    movedIssues: new Map(),
    ownErrors: new Map(),
    unboundErrors: new Map(),
    globalErrors: runtime.globalErrors,
  });
}
