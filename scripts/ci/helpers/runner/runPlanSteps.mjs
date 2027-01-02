import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";

/**
 * Runs only Yarn argument arrays sequentially, retaining the first failure code.
 * @param {object[]} shards Named command groups from a selected plan.
 * @param {object} options Explicit cwd, environment, tier, dry-run flag and logger.
 * @returns {object} Exit code and results, including commands skipped after failure.
 */
export function runPlanSteps(shards, { root, env, dryRun, log, tier = "pr" }) {
  if (tier !== "pr" && tier !== "pre-release")
    throw new Error(`Invalid check tier: ${tier}`);
  const commandEnv = { ...env };
  if (tier === "pr") commandEnv.SCHEMA_FORM_TEST_PROFILE = "pr";
  else delete commandEnv.SCHEMA_FORM_TEST_PROFILE;
  // The schema-form scale tables measure 4,096 fields only in the complete range, which pre-release runs.
  if (tier === "pre-release") commandEnv.SCHEMA_FORM_SCALE_RANGE = "complete";
  else delete commandEnv.SCHEMA_FORM_SCALE_RANGE;
  // Only a step that names a share of the answer tables judges a part of them, and a step judges every test group.
  delete commandEnv.SCHEMA_FORM_TABLE_SHARE;
  delete commandEnv.SCHEMA_FORM_TEST_GROUP;
  const results = [];
  let exitCode = 0;
  for (const shard of shards) {
    for (const step of shard.steps) {
      if (
        !Array.isArray(step.args) ||
        step.args.some((arg) => typeof arg !== "string") ||
        typeof step.label !== "string" ||
        Object.values(step.env ?? {}).some((value) => typeof value !== "string")
      )
        throw new Error("Invalid check-plan command");
      const args =
        step.kind === "test"
          ? [...step.args, "--testTimeout=120000", "--passWithNoTests"]
          : step.args;
      let status = exitCode ? "skipped" : "planned";
      const start = performance.now();
      if (!exitCode) {
        log(`::group::${shard.name}: ${step.label}\nyarn ${args.join(" ")}`);
        if (!dryRun) {
          const result = spawnSync("yarn", args, {
            cwd: root,
            env: { ...commandEnv, ...step.env },
            stdio: "inherit",
            shell: false,
          });
          exitCode = result.status ?? 1;
          status = exitCode
            ? `failed (${exitCode}${result.signal ? `, ${result.signal}` : ""})`
            : "passed";
          if (result.error) log(result.error.message);
        }
        log("::endgroup::");
      }
      results.push({
        ...step,
        args,
        shard: shard.name,
        status,
        seconds: (performance.now() - start) / 1000,
      });
    }
  }
  return { exitCode, results };
}
