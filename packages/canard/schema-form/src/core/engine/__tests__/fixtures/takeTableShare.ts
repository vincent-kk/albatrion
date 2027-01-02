/**
 * Take the share of a table that this run judges. CI judges the tables in several unit jobs, because one file that walks a whole table
 * outlasts a job: each job sets `SCHEMA_FORM_TABLE_SHARE` to its number and their count, such as `2/12`, and the jobs together judge
 * everything once. Without the variable a run judges the whole. A file that takes a share has to stand in `tableFiles` of
 * `scripts/ci/helpers/plan/helpers/partitionSchemaFormUnitFiles.mjs`, which gives it to every job.
 * @param items - What the walk goes through, in an order that spreads the long ones.
 * @param share - The number of the share from 1 and the count of shares.
 * @returns The items of the share, or all of them without one.
 * @throws When the share is not of that form, so that a mistyped one does not pass with nothing judged.
 */
export function takeTableShare<Item>(
  items: readonly Item[],
  share = process.env.SCHEMA_FORM_TABLE_SHARE,
): readonly Item[] {
  if (share === undefined) return items;
  const [, number, count] = /^([1-9]\d*)\/([1-9]\d*)$/.exec(share) ?? [];
  if (!(Number(number) <= Number(count)))
    throw new Error(
      `SCHEMA_FORM_TABLE_SHARE must name a share such as 2/12, not ${share}`,
    );
  return items.filter(
    (_, index) => index % Number(count) === Number(number) - 1,
  );
}
