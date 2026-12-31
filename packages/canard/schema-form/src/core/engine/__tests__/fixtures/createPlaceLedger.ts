import type { FieldNode } from '@/schema-form/core/surface';

/** One place of the data: what validations said of it, and the places below it. It stays when a value is replaced. */
interface Place {
  /** The message of the last validation that was asked for this place or one above it. */
  message?: string;
  /** The message of the last validation at all. */
  latest?: string;
  /** Whether a validation was asked for exactly this place. */
  isJudged?: boolean;
  /** Whether some node edited the place at the last look. */
  isEdited?: boolean;
  readonly named: Map<string, Place>;
}

/** What every node shows by its address: messages at values it edits, and at places without a field. */
export type ShownMessages = Record<string, readonly [string[], string[]]>;

/**
 * Keep by hand what the errors of a form must be. The places are a tree of their own, so an array verb moves them by moving a member of
 * a list, and nothing here reads an address that the form wrote. Written from `processes/validate/DETAIL.md` and not from the code.
 */
export function createPlaceLedger() {
  const root: Place = { named: new Map() };
  const open = (path: string): Place => {
    let place = root;
    for (const name of path.split('/').slice(1)) {
      const next = place.named.get(name) ?? { named: new Map() };
      place.named.set(name, next);
      place = next;
    }
    return place;
  };
  const visit = (place: Place, path: string, see: (place: Place, path: string) => void): void => {
    see(place, path);
    for (const [name, below] of place.named) visit(below, path + '/' + name, see);
  };
  const listMessages = (place: Place): string[] => {
    const messages: string[] = [];
    visit(place, '', ({ message }) => void (message && messages.push(message)));
    return messages;
  };
  /** Find for every place the node that edits it: the one there, or one above that edits all below as one value or has no field for it. */
  const findEditors = (form: FieldNode, isDeclared: (path: string) => boolean): Map<Place, FieldNode | undefined> => {
    const editors = new Map<Place, FieldNode | undefined>();
    const assign = (place: Place, editor: FieldNode | undefined) => visit(place, '', (below) => void editors.set(below, editor));
    const walk = (node: FieldNode, place: Place): void => {
      editors.set(place, node);
      const { children } = node as { children: readonly FieldNode[] | null };
      for (const [name, below] of place.named) {
        const child = children?.find((each) => each.name === name);
        if (child) walk(child, below);
        else assign(below, children && isDeclared(node.path + '/' + name) ? undefined : node);
      }
    };
    walk(form, root);
    return editors;
  };
  /** Forget the items past the end of every list, with what is known of them. */
  const dropMissingItems = (node: FieldNode, place: Place | undefined): void => {
    if (!place) return;
    const { value, children } = node as { value: unknown; children: readonly FieldNode[] | null };
    const count = Array.isArray(value) ? value.length : children && value === undefined ? 0 : Infinity;
    for (const name of [...place.named.keys()])
      if (/^\d+$/.test(name) && Number(name) >= count) place.named.delete(name);
    for (const child of children ?? []) dropMissingItems(child, place.named.get(child.name));
  };
  return {
    /**
     * Look at the tree after it changed or a verdict came. A change ends the verdict of a place that lost its editor or got one, and
     * forgets the items that are gone.
     */
    look(form: FieldNode, isDeclared: (path: string) => boolean, isChange: boolean): void {
      if (isChange) dropMissingItems(form, root);
      for (const [place, editor] of findEditors(form, isDeclared)) {
        if (isChange && place.isEdited !== (editor !== undefined)) {
          place.message = undefined;
          place.latest = undefined;
        }
        place.isEdited = editor !== undefined;
      }
    },
    /** Take a verdict of the whole form that was asked for one place. */
    judge(scope: string, verdict: ReadonlyMap<string, string>): void {
      for (const path of [scope, ...verdict.keys()]) open(path);
      const isAsked = (path: string) => path === scope || path.startsWith(scope + '/');
      visit(root, '', (place, path) => {
        place.latest = verdict.get(path);
        if (isAsked(path)) place.message = place.latest;
      });
      open(scope).isJudged = true;
    },
    /** Follow an array verb: the members from `index` on move, and the removed ones and those past the last item end. */
    splice(path: string, length: number, index: number, removed: number, added: number): void {
      const array = open(path);
      const members = Array.from({ length }, (_, at): Place => array.named.get(String(at)) ?? { named: new Map() });
      members.splice(index, removed, ...Array.from({ length: added }, (): Place => ({ named: new Map() })));
      array.named.clear();
      for (const [at, member] of members.entries()) array.named.set(String(at), member);
    },
    /** What each node of a form shows, as its tree is now. A place that is declared and has no field is shown nowhere. */
    read(form: FieldNode, isDeclared: (path: string) => boolean): { shown: ShownMessages; global: string[] } {
      const shown: ShownMessages = {};
      const walk = (node: FieldNode, place: Place, isAbove: boolean): void => {
        const isCovered = isAbove || place.isJudged === true;
        const own: string[] = [];
        const unbound: string[] = [];
        if (isCovered)
          if (!node.children) own.push(...listMessages(place));
          else {
            if (place.message) own.push(place.message);
            const names = node.children.map(({ name }) => name);
            for (const [name, below] of place.named)
              if (!names.includes(name) && !isDeclared(node.path + '/' + name))
                unbound.push(...listMessages(below));
          }
        shown[node.path] = [own.sort(), unbound.sort()];
        for (const child of node.children ?? [])
          walk(child as FieldNode, place.named.get(child.name) ?? { named: new Map() }, isCovered);
      };
      walk(form, root, false);
      const global: string[] = [];
      visit(root, '', ({ latest }) => void (latest && global.push(latest)));
      return { shown, global: global.sort() };
    },
  };
}
