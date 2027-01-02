import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import {
  partitionSchemaFormUnitFiles,
  tableFiles,
} from "../helpers/plan/helpers/partitionSchemaFormUnitFiles.mjs";
import { readTrackedFiles } from "../helpers/workspaces/readTrackedFiles.mjs";

/** This superset keeps the selection job install-free. Vitest supplies actual project membership at runtime. */
const candidates = readTrackedFiles(
  fileURLToPath(new URL("../../../", import.meta.url)),
)
  .filter((path) =>
    /^packages\/canard\/schema-form\/.*\.(?:spec|test)\.ts$/.test(path),
  )
  .map((path) => path.slice("packages/canard/schema-form/".length));

/** The files of a shard that no other shard has. */
const own = (shard) => shard.filter((path) => !tableFiles.includes(path));

test("every shard has the table files, and every other tracked unit candidate belongs to exactly one deterministic shard", () => {
  assert.ok(candidates.length > 800);
  const shards = partitionSchemaFormUnitFiles(candidates, 3);
  assert.equal(shards.length, 3);
  for (const shard of shards) {
    assert.deepEqual(shard.slice(0, tableFiles.length), tableFiles);
    assert.ok(own(shard).length > 0);
  }
  assert.deepEqual(
    [...shards.flatMap(own), ...tableFiles].sort(),
    [...candidates].sort(),
  );
  assert.deepEqual(
    shards,
    partitionSchemaFormUnitFiles(candidates.toReversed(), 3),
  );
});

test("a run that does not find a table file fails instead of passing without its share", () => {
  for (const missing of tableFiles)
    assert.throws(
      () =>
        partitionSchemaFormUnitFiles(
          candidates.filter((path) => path !== missing),
          3,
        ),
      (error) => error.message.includes(missing),
    );
});

test("the table files are those that take a share of a table", () => {
  const root = new URL(
    "../../../packages/canard/schema-form/",
    import.meta.url,
  );
  const sharing = candidates.filter((path) =>
    /(?<!["'`\/])\btakeTableShare\(/.test(
      readFileSync(new URL(path, root), "utf8"),
    ),
  );
  // Its own test takes shares of a list, not of a table.
  assert.deepEqual(
    sharing.filter((path) => !path.endsWith("/takeTableShare.test.ts")).sort(),
    [...tableFiles].sort(),
  );
});

test("the three most expensive files that no share divides land in different shards", () => {
  const models = [
    "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/stoppedInputs.workload.test.ts",
    "src/core/engine/__tests__/unanswered-areas/unrelatedDeclarations.workload.test.ts",
    "src/core/engine/processes/validate/__tests__/validation.route-moved-definitions.workload.test.ts",
  ];
  assert.ok(models.every((path) => candidates.includes(path)));
  const shards = partitionSchemaFormUnitFiles(candidates, 3);
  assert.deepEqual(
    shards.map((shard) => models.filter((path) => shard.includes(path)).length),
    [1, 1, 1],
  );
});

test(
  "the CI sequencer partitions every file discovered by the unchanged unit project",
  {
    skip: existsSync(
      new URL("../../../node_modules/vitest/package.json", import.meta.url),
    )
      ? false
      : "Vitest is unavailable in the install-free selection job",
  },
  async () => {
    const { createVitest } = await import("vitest/node");
    const root = fileURLToPath(
      new URL("../../../packages/canard/schema-form/", import.meta.url),
    );
    const config = fileURLToPath(
      new URL("../helpers/plan/schemaFormUnit.config.mjs", import.meta.url),
    );
    const partitions = [];
    let expected;
    for (const shard of [undefined, "1/3", "2/3", "3/3"]) {
      const vitest = await createVitest("test", {
        root,
        project: ["unit"],
        watch: false,
        ...(shard ? { shard, config } : {}),
      });
      try {
        const files = await vitest.globTestSpecifications();
        if (shard) {
          assert.equal(vitest.config.maxWorkers, 4);
          const Sequencer = vitest.config.sequence.sequencer;
          const selected = await new Sequencer(vitest).shard(files);
          assert.ok(selected.length > 0);
          partitions.push(selected.map(({ moduleId }) => moduleId));
        } else {
          expected = files.map(({ moduleId }) => moduleId).sort();
        }
      } finally {
        await vitest.close();
      }
    }
    assert.ok(expected.length > 800);
    const isTable = (path) => tableFiles.some((file) => path.endsWith(file));
    assert.deepEqual(
      [
        ...partitions.flat().filter((path) => !isTable(path)),
        ...partitions[0].filter(isTable),
      ].sort(),
      expected,
    );
  },
);
