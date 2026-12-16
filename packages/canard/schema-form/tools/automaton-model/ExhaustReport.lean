import AutomatonModel.Exhaust
import AutomatonModel.Schema.Exhaust
import AutomatonModel.Schema.OutputExhaust
import AutomatonModel.Schema.WriteExhaust
import AutomatonModel.Schema.StrategyExhaust
import AutomatonModel.Schema.InitializationExhaust
open AutomatonModel.Exhaust AutomatonModel.PassingSheet

/-- Compare every engine with the answer sheets. Fails when the intended one disagrees or a broken one agrees. -/
def main (args : List String) : IO UInt32 := do
  let complete := args.contains "complete"
  let authoredDepth := if complete then 3 else 1
  let priceDepth := if complete then 6 else 4
  let rowDepth := if complete then 5 else 3
  let passingDepth := if complete then 4 else 3
  let tupleDepth := if complete then 3 else 2
  let failed := AutomatonModel.Schema.Exhaust.failingScenario authoredDepth
  let declarations := failed.isNone
  IO.println s!"authored declarations (512 combinations, two key orders, two loads, depth {authoredDepth}): {declarations}"
  if let some index := failed then IO.println s!"first failing authored scenario: {index}"
  let output := AutomatonModel.Schema.OutputExhaust.agrees
  IO.println s!"published output ({AutomatonModel.Schema.OutputExhaust.cases} cases): {output}"
  let writes :=  AutomatonModel.Schema.WriteExhaust.agrees
  IO.println s!"input edits ({AutomatonModel.Schema.WriteExhaust.cases} histories): {writes}"
  let strategyMismatch := AutomatonModel.Schema.StrategyExhaust.firstMismatch 3
  let strategies := strategyMismatch.isNone
  IO.println s!"terminal and branch ({AutomatonModel.Schema.StrategyExhaust.cases} histories): {strategies}"
  if let some inputs := strategyMismatch then IO.println s!"first failing strategy history: {repr inputs}"
  let initialization := AutomatonModel.Schema.InitializationExhaust.comparison
  IO.println s!"initialization ({AutomatonModel.Schema.InitializationExhaust.cases} reset histories): {initialization}"
  let mut isRight := true
  IO.println s!"price histories {acts.length ^ priceDepth}, row histories up to {rowActs.length ^ rowDepth}, tuple histories {tupleActs.length ^ tupleDepth}, passing histories {2 * edits.length ^ passingDepth}"
  for (name, run) in engines do
    let price := agreesOnPrice run priceDepth
    let rows := agreesOnRows run rowDepth
    let passing := agreesOnPassing run passingDepth
    IO.println s!"{name}: price {price}, rows {rows}, passing {passing}"
    if name == "intended" then
      let tuple := agreesOnTuple run tupleDepth
      IO.println s!"{name}: tuple {tuple}"
      isRight := isRight && tuple
    isRight := isRight && (price && rows && passing) == (name == "intended")
  return if isRight && declarations && output && writes && strategies && initialization then 0 else 1
