import type { IssueRuntime, PendingIssueChanges } from '../../../../../../structures/record';

/**
 * Read what the next delivery compares the shown issues with; the first change since the last delivery starts it.
 * @param runtime - The root's runtime, which keeps it until the delivery.
 */
export function openIssueChanges<Self>(runtime: IssueRuntime<Self>): PendingIssueChanges<Self> {
  return (runtime.pendingIssueChanges ??= {
    reassignedPaths: new Set(),
    origins: new Map(),
    own: new Map(),
    unbound: new Map(),
    globalErrors: runtime.globalErrors,
  });
}
