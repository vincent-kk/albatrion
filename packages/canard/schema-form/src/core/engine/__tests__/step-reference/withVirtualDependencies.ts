import { append } from './append';
import type { Declaration } from './declarations';
import type { Field } from './types';

/**
 * Widen graph reads of virtual paths to their real member addresses.
 * @param rules - Declarations with positional expression inputs.
 * @param fields - Current source layout, including virtual views.
 * @returns Declarations for scheduling, retaining positions of original inputs.
 */
export function withVirtualDependencies(
  rules: Declaration[],
  fields: Field[],
): Declaration[] {
  const views = fields.flatMap(({ path, template, parent }) =>
    template.virtualMembers && parent
      ? [
          {
            path,
            members: template.virtualMembers.map((name) =>
              append(parent.path, name),
            ),
          },
        ]
      : [],
  );
  if (views.length === 0) return rules;
  return rules.map((rule) => {
    const aliases = rule.reads.flatMap((read) =>
      views.flatMap(({ path, members }) => {
        if (read === path) return members;
        if (!read.startsWith(path + '/')) return [];
        const [position, ...tail] = read.slice(path.length + 1).split('/');
        if (!/^(0|[1-9][0-9]*)$/.test(position)) return [];
        const member = members[Number(position)];
        if (member === undefined) return [];
        return [tail.length === 0 ? member : member + '/' + tail.join('/')];
      }),
    );
    return aliases.length
      ? { ...rule, reads: [...rule.reads, ...aliases] }
      : rule;
  });
}
