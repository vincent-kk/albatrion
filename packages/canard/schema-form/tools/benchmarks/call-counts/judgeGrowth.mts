// Judges the growth growth.mts found against growing-functions.tsv: by name, and by amount at the sizes the list was made at.

/** Work that grows with the form. `amount` is how many more runs one more field or row brings to the two
 * counted inputs; a refused form has none. */
export interface Growth {
  /** The scenario, the function and its file, separated by tabs as in the list. */
  readonly name: string;
  readonly amount?: number;
}

// One visit per row that becomes two, or two that become three, passes this; calls that do not depend on the rows cancel out.
const CLEAR_CHANGE = 1.25;

/** Read a line of the list: three columns that name the work, then its amount. */
const readRow = (line: string): Growth => {
  const columns = line.split('\t');
  return { name: columns.slice(0, 3).join('\t'), amount: columns[3] === undefined ? undefined : Number(columns[3]) };
};
/** Write a growth as a line of the list. */
const formatRow = ({ name, amount }: Growth) => (amount === undefined ? name : `${name}\t${Number(amount.toFixed(2))}`);

/**
 * List what differs from the known growth, each with what to do about it.
 * @param found - What grows now.
 * @param lines - The rows of the list for the scenarios that ran.
 * @param comparesAmounts - Whether the sizes are the ones the amounts were counted at.
 */
export function judgeGrowth(found: readonly Growth[], lines: readonly string[], comparesAmounts: boolean): string[] {
  const listed = new Map(lines.map(readRow).map((row) => [row.name, row]));
  const names = new Set(found.map(({ name }) => name));
  const messages: string[] = [];
  for (const growth of found) {
    const known = listed.get(growth.name);
    if (!known) messages.push(`new growth: ${formatRow(growth)}`);
    else if (!comparesAmounts || growth.amount === undefined) continue;
    else if (known.amount === undefined || Number.isNaN(known.amount)) messages.push(`the row has no amount, write it: ${formatRow(growth)}`);
    else if (growth.amount > known.amount * CLEAR_CHANGE) messages.push(`grows faster than the listed ${known.amount}: ${formatRow(growth)}`);
    else if (growth.amount * CLEAR_CHANGE < known.amount) messages.push(`grows slower than the listed ${known.amount}, lower the number: ${formatRow(growth)}`);
  }
  for (const [name] of listed) if (!names.has(name)) messages.push(`no longer grows, remove the row: ${name}`);
  return messages;
}
