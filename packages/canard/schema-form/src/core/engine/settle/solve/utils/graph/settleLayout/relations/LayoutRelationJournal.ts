/** One Solve's first edits to the reader buckets shared by its relations. */
export class LayoutRelationJournal {
  private readonly captured = new WeakMap<object, Set<string>>();
  private readonly undos: (() => void)[] = [];

  /**
   * Save the earlier value of an index bucket before mutating it.
   * @param store - Channel that owns the bucket
   * @param pointer - Exact address of the bucket in that channel
   * @param snapshot - Capture a restoration with the earlier readers in order
   */
  capture(store: object, pointer: string, snapshot: () => () => void): void {
    let captured = this.captured.get(store);
    if (!captured) this.captured.set(store, (captured = new Set()));
    if (captured.has(pointer)) return;
    captured.add(pointer);
    this.undos.push(snapshot());
  }

  /** Whether the Solve changed any reader bucket shared with its predecessor. */
  get hasEdits(): boolean {
    return this.undos.length > 0;
  }

  /** Restore only touched index buckets before reverting the relation pointer. */
  undo(): void {
    for (let index = this.undos.length - 1; index >= 0; index--)
      this.undos[index]();
    this.undos.length = 0;
  }
}
