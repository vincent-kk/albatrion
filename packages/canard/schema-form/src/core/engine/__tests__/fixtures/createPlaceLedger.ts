import type { FieldNode } from '@/schema-form/core/surface';

/** One place of the data: what validations said of it, and the places below it. It stays when a value is replaced. */
interface Place {
  /** The message of the last validation that was asked for this place or one above it. */
  message?: string;
  /** The message of the last validation at all. */
  latest?: string;
  /** Whether a validation was asked for exactly this place. */
  isJudged?: boolean;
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
  return {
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
    /** End what was said of a place and of all below it, because its field went or came. */
    end(path: string): void {
      visit(open(path), '', (place) => {
        place.message = undefined;
        place.latest = undefined;
      });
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
