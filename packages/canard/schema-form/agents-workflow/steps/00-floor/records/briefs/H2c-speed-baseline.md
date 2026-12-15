# Follow-up: a short summary record and the formal speed baseline

Same repository, branch, package and constraints as `H2b-speed-build.md`. No other worker is running; the workspace is quiet for the whole task.

## What changed since your report

- The branch point of step 00 is taken (`agents-workflow/steps/00-floor/records/H4-BRANCH-POINT.md`), and the context repair is in. The baseline is measured on the current `HEAD` commit; read it with `git rev-parse HEAD` when you start and build the present side from that commit.
- The raw record you wrote (12.9 MB) was removed from the repository. Raw records are run output and are never committed: `agents-workflow/steps/*/records/speed/` is ignored by git, and the provisional one is under `tools/step-engine/out/speed/`.

## What to do

1. **A summary a person can read.** Vincent's words: nobody reads 12 megabytes, and that much detail is needed only for a pinpoint comparison. Add a summary writer to `bench/speed/`: from one raw record it writes a small text file with a header (date, present commit, base commit, mode, Node version, machine, noise bound, wall time, counts of compared / single-side / refused / incomparable cells) and one line per cell: operation, width, status, base ms/op, present ms/op, ratio, Q1, Q3, and the refusal name or the reason when there is no ratio. Tab-separated, sorted by operation then width, a few kilobytes. The run commands write the summary next to the raw record automatically. `compare` accepts two summaries as well as two raw records and prints the change of each ratio with the within-noise mark; the raw record is needed only when someone wants the rounds of one cell.
2. **Where things go.** Raw records: the ignored output folder (`tools/step-engine/out/speed/` by default; keep the option to choose another). Summaries that are kept: `agents-workflow/steps/<step>/records/speed-summaries/<date>-<commit>-<mode>.tsv`, committed. Make the default paths do this so nobody has to remember it.
3. **The formal baseline.** With bundles built for the current `HEAD`: run `standard` twice and `full` once, each alone. Report the wall time of each, the time the first build of both bundles takes from an empty cache if you have to rebuild (otherwise say the cache was reused), and whether the two `standard` runs agree within the noise bound cell by cell; list the cells that do not. Keep the three summaries under `agents-workflow/steps/00-floor/records/speed-summaries/`.
4. **Report.** Add a section "Formal baseline" to `agents-workflow/steps/00-floor/records/H2b-SPEED-BUILD.md`: the commit, the three wall times, the agreement of the two standard runs, and one table of the `full` ratios by operation and width. Update the command description in `agents-workflow/tools/README.md` for the summary.

## Constraints

As before: nothing outside `bench/speed/`, the two documents named, `package.json` scripts if a script changes, and the summaries; no product source, test or expectation; no commit, push, stash or reset; `git`, `yarn`, `npm` alone in their shell call. The tool still reports without judging. Report done with `worker_done`, summarizing in a few lines.
