import type { CompileUnit } from '../../../types/compileUnit';

/** List the units that use a template, its parent among them. */
const listUsers = ({ parent, users = [] }: CompileUnit): CompileUnit[] =>
  parent ? [parent, ...users] : users;

/**
 * Mark every template that comes back to itself: following the units that use it leads to the template again. Each unit and each
 * use is followed once.
 * @param units - Every unit, after every template is opened; sets `isRecursive` on their graphs.
 */
export function markRepeatingTemplates(units: readonly CompileUnit[]): void {
  /** When a unit was reached; `Infinity` once its circle is complete, so that nothing joins it any more. */
  const reached = new Map<CompileUnit, number>();
  const open: CompileUnit[] = [];
  /** Reach a unit, and tell the earliest unit of those still open that it leads to. */
  const reach = (unit: CompileUnit): number => {
    const own = reached.size;
    reached.set(unit, own);
    open.push(unit);
    const users = listUsers(unit);
    let earliest = own;
    for (const user of users)
      earliest = Math.min(earliest, reached.get(user) ?? reach(user));
    if (earliest < own) return earliest;
    const circle = open.splice(open.lastIndexOf(unit));
    for (const member of circle) {
      reached.set(member, Infinity);
      if (
        circle.length > 1 ||
        users.includes(member) ||
        member.isPropertyRegion
      )
        member.graph.isRecursive = true;
    }
    return Infinity;
  };
  for (const unit of units) if (!reached.has(unit)) reach(unit);
}
