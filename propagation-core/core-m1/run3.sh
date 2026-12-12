#!/bin/zsh
# Usage: zsh run.sh [scenario=size ...]
# Copy of ratio-1210/run.sh: probe engine (slot 'rebuilt' in the JSON) / earlier (41c0ce5b0) per operation,
# one scenario per process, 5 recorded rounds (+1 warm-up), min-ms per driver.mts, foreign-process check
# before and after each cell with up to 2 repeats of an overlapped cell. Results: out/time/<scenario>-<size>.json.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
EARLIER=/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs
OUT=$S/out/time3; mkdir -p $OUT
CELLS=("$@")
if (( ${#CELLS} == 0 )); then
  for sc in commit leaf-write object-write; do
    for n in 64 256 1024; do CELLS+=("$sc=$n"); done
  done
fi
foreign() { ps -Ao pid,command | grep -Ei 'vitest|yarn|tsx|rolldown|node .*build' | grep -v -e grep -e probe-core-c -e "^ *$$ " ; }
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for cell in $CELLS; do
  mode=-; case $cell in *:u) mode=uncached; cell=${cell%:u};; esac
  sc=${cell%=*}; n=${cell#*=}
  for attempt in 1 2 3; do
    before=$(foreign)
    node --expose-gc --import tsx $S/driver.mts $EARLIER $mode $sc $n 5 $OUT/$sc-$n.json cap=500
    after=$(foreign)
    if [[ -z "$before$after" ]]; then echo "CLEAN $sc=$n $mode attempt $attempt"; break; fi
    echo "OVERLAP on $sc=$n attempt $attempt:"; echo "$before$after"
  done
done
node -e '
const fs=require("fs"),d=process.argv[1];
const rows=fs.readdirSync(d).filter(f=>f.endsWith(".json")).map(f=>JSON.parse(fs.readFileSync(d+"/"+f)));
const order=["commit","leaf-write","object-write","load-defaults","context-change","array-front-insert","active-toggle","branch-switch"];
rows.sort((a,b)=>(order.indexOf(a.scenario)-order.indexOf(b.scenario))||a.size-b.size);
console.log("scenario\tn\tearlier ms\tprobe ms\tratio median [min, max]\tmin-ms\tops/slot");
for(const r of rows){ if(r.unavailable){console.log(r.scenario+"\t"+r.size+"\tunavailable "+JSON.stringify(r.unavailable));continue;}
 console.log([r.scenario,r.size,r.earlierMs.toPrecision(3),r.rebuiltMs.toPrecision(3),r.ratioMedian.toFixed(3)+" ["+r.ratioMin.toFixed(3)+", "+r.ratioMax.toFixed(3)+"]",r.minMs,r.operationsPerSlot.join("/")].join("\t"));}
' $OUT
