/** What the form keeps of one issue that a validation found. */
export interface HeldIssue {
  /** As the validator gave it. */
  readonly givenIssue: { readonly dataPath: string };
  /** As it is shown: with the address its place has now. It is `givenIssue` again when the place comes back. */
  shownIssue: { readonly dataPath: string };
  /** Whether it is in effect at its place: it is of the last validation that was asked for the place or for one above. */
  isEffective: boolean;
  /** Whether the latest verdict has it, so that the list of the form tells of it. An issue that is neither has ended. */
  isLatest: boolean;
  /** Its number among the issues in effect, which every list keeps. */
  effectiveIndex: number;
  /** Whether some node edits the place, as the tree was looked at last. Undefined until the first look after a validation told of it. */
  hasEditor?: boolean;
}

/**
 * A place of the data with what validations said of it. The places form a tree of their own beside the nodes, because a place keeps its
 * verdict while another node, or none, edits it.
 */
export interface VerdictPlace {
  /** The key or position in the place above. */
  name: string;
  /** Absent for the form itself, and for a place whose address nobody can read. */
  parent?: VerdictPlace;
  /** The places below by name, as far as a validation told of them or was asked for them. */
  readonly children: Map<string, VerdictPlace>;
  /** The issues at exactly this place. */
  issues: HeldIssue[];
  /** Whether a validation was asked for exactly this place. */
  isJudged: boolean;
}

/** Everything a form keeps of its validations since the errors were last cleared. */
export interface HeldVerdict {
  /** The place of the form itself. */
  readonly root: VerdictPlace;
  /** The issues in effect, in order. */
  effectiveIssues: readonly HeldIssue[];
  /** The issues of the latest verdict, in its order: the list of the form. */
  latestIssues: readonly HeldIssue[];
}

/** What an operation did to the shape of the form while a verdict is kept, and what the next delivery compares with. */
export interface IssueChanges<Self> {
  /** Whether the nodes or their selected declarations changed since the shown issues were looked at. */
  isReshaped: boolean;
  /** The nodes whose value has another number of items since then, or became a list or stopped to be one. */
  readonly resizedNodes: Set<Self>;
  /** The issues that moved to another address since the last delivery, each as it was shown then. */
  readonly movedIssues: Map<HeldIssue, HeldIssue['shownIssue']>;
  /** The issues that nodes showed at the values they edit when the last delivery left them. */
  readonly ownErrors: Map<unknown, readonly unknown[]>;
  /** What nodes showed at places without a field then. */
  readonly unboundErrors: Map<Self, readonly { readonly dataPath: string }[]>;
  /** The list of the form then. */
  readonly globalErrors: readonly { readonly dataPath: string }[] | undefined;
}
