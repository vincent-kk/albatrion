# Commands and evidence
All engine runs were launched from the verify schema-form workspace (PKG). S is the directory above this report; A is admission-one, C=A/copy, B=S/gates-br8. The compiler diff is probe.diff (original evidence: probe.diff). Node 24.20.0, TSX_DISABLE_CACHE=1 and TMPDIR under A were used for runs. Scripts may emit their own timing diagnostics; the report uses instruction counters only.

| Command from PKG (A, B, C, S denote paths) | Output |
|---|---|
| `cp -RP "$B" "$C"`; replace absolute prefix in non-record text files, preserving symlinks; `zsh "$C/harness/ownCopy.sh" "$C"` then same with `"$A"` for the nested path | `logs/repoint*.log`, `logs/ownCopy-exact.log`, `logs/ownCopy.log` |
| `zsh "$C/harness/rungates.sh" one` | `logs/gates.log`; `copy/out/one-gates.{json,log}` |
| `zsh "$C/harness/rungate.sh" 1 2 3 4 5 6 7 8` | `logs/rungate.log`; `copy/out/gate-[1-8].log` |
| `zsh "$C/harness/runfeat.sh" inject 1 2 3 4 5 6 7 8` | `logs/inject.log`; `logs/inject-standalone/feat-inject-[1-8].log` |
| `zsh "$C/harness/runa.sh" 1 2 3 4 5 6 7 8` | `logs/runa.log`; `copy/out/b[1-8]-{new,product}.jsonl` |
| `zsh "$C/harness/runarr.sh" 1 2 3 4 5 6 7 8` | `logs/runarr.log`; `copy/scratchAH/arr[1-8]-{new,product}.jsonl` and comparison text |
| `zsh "$C/harness/standingChecks.sh" one` | `logs/standing.{log,exit}`; `copy/out/one-standing/` |
| `zsh "$C/harness/standingChecks.sh" recovery checkInjectionLineage` after supplying the relative read-only inj-search link | `logs/lineage-recovery.log` |
| `INSTR_OPTIMIZING=0 INSTR_RATIO_LIMIT=1.03 zsh "$C/harness/instr.sh" one-vs-br8 "$B" commit=64 commit=256 context-change=64 leaf-write=256 object-write=256 object-write=1024 load-defaults=256` | `logs/instructions.log`; `copy/out/one-vs-br8-instr/` |
| Same instr.sh command with label one-instr-recheck and cells leaf-write=256 load-defaults=256 | `logs/instructions-recheck.log`; `copy/out/one-instr-recheck-instr/` |
| `zsh "$C/harness/refusals.sh" br8`, then labels base-tests, probe-tests and probe-supplement | `logs/refusals-{base,base-tests,probe,probe-supplement}.log` |
| `ADMISSION_RECORD="$A/logs/judge-matrix.jsonl" GATES_OUTPUT="$C/out/matrix-gates.json" P1_ARM=new node --import tsx --import "$C/harness/register.mjs" --import "$C/judge/ref-gates/register.mjs" --import "$A/register.mjs" "$C/judge/gates-def/run.mts"` | `logs/judge-matrix.{log,jsonl}`; additional capture matched the 2,561 original scene IDs and both route arms |
| `ADMISSION_LABEL=probe-tests node ../../../node_modules/vitest/vitest.mjs run --config "$A/vitest.config.mts" --configLoader runner --project unit --project render --maxWorkers=3 --reporter=dot <paths in focused-test-files.txt>`; repeat with label base-tests and --maxWorkers=2 | `logs/{probe,base}-tests.log`, matrix JSONL, `copy/out/instrument-{probe,base}-tests-whole.jsonl`. The base config intercepts only the compile entry and reads BR8's function. |
| Same Vitest command for probe-supplement, --maxWorkers=2 and -t plus file paths in supplement-selection.json | `logs/probe-supplement.log`, matrix JSONL, supplemental refusal table |
| `ADMISSION_RECORD="$A/logs/witnesses-v2-matrix.jsonl" P1_ARM=new node --import tsx --import "$C/harness/register.mjs" "$A/witnesses.mts"` | `logs/witnesses-v2.log` and matrix JSONL |
| `node --import tsx "$A/contract-cells.mts"` | `logs/contract-cells-v3-matrix.jsonl`, supplemental direct contract inputs |
| `ADMISSION_RECORD="$A/logs/gb-matrix.jsonl" P1_ARM=new node --import tsx --import "$C/harness/register.mjs" "$A/replay.mts" "$S/gb-cut/replay/out/witness-contract.jsonl" gb` | `logs/gb-matrix.{log,jsonl}` |
| `P1_ARM=new node --import tsx --import "$C/harness/register.mjs" "$A/replay.mts" "$A/logs/probe-supplement-matrix.jsonl" stack` | `logs/ref-stack.log` |
| `P1_ARM=new node --max-old-space-size=256 --import tsx --import "$C/harness/register.mjs" --import "$C/judge/ref-gates/register.mjs" --import "$C/harness/referenceCohortRegister.mjs" --import "$A/register-trace.mjs" "$S/rec-search/check-<case>.mts"` for frontier, extended, incremental; frontier detail used register-trace-detail.mjs in place of register-trace.mjs | `logs/trace-*.log` read-only diagnostic load hooks; standing runs were unmodified |
| `python3 "$A/summarize.py" "$B"`; `python3 "$A/audit.py" "$B" "$S/quality-gate-2/branches.tsv"` | Route, endpoint, matrix and mode TSVs; `logs/{matrix-summary,mode-count}.log` |
