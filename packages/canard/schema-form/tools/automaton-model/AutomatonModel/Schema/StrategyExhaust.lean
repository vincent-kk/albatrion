import AutomatonModel.Schema.StrategyAnswer
import AutomatonModel.Schema.StrategyScenes

namespace AutomatonModel.Schema.StrategyExhaust
open Engine Hard Scenes StrategyScenes Shape

private def authored := switchBox [("p", scalar .string []), ("h", hiddenText none),
  ("d", scalar .string [.default (some (str "D"))]),
  ("n", scalar .number [.controls {
    derived := some (some ⟨[.value 2 ["q"]], give fun rs => 2 * int (rs.headD none)⟩) }])]

private def initial := load [("q", num 1), ("close", bool false), ("show", bool false),
  ("box", .obj [("p", str "P"), ("h", str "H")])]

private def asInput : StrategyAnswer.Input → Input
  | .terminal enabled => switchMode enabled
  | .showHidden enabled => showHidden enabled
  | .quantity quantity => writeNumber quantity
  | .plain value => .write (.prop (at_ "box") "p") (str value)
  | .whole => boxInput [("p", str "W"), ("h", str "X")]

private def expected (contents : StrategyAnswer.Contents) : Data :=
  let stringPair := fun key value => (key, value.map Data.str)
  let pairs := [stringPair "p" contents.plain, stringPair "h" contents.hidden,
    stringPair "d" contents.initial, ("n", contents.computed.map Data.num)]
  Data.obj (pairs.filterMap fun (key, value) => value.map (key, ·))

private def agreesAt (actual : State) (answer : StrategyAnswer.State) : Bool :=
  let value := actual.out.at [.property "box"]
  value.map Data.forExpression == some (expected (StrategyAnswer.readings answer)).forExpression &&
    actual.live.any (fun p => p.slot == at_ "box" && p.output.terminal == answer.terminal)

private def compareHistories (F : Form) : Nat → State → StrategyAnswer.State →
    Option (List StrategyAnswer.Input)
  | 0, actual, answer =>
    if agreesAt actual answer then none else some []
  | remaining + 1, actual, answer =>
    if !agreesAt actual answer then some [] else
      StrategyAnswer.inputs.findSome? fun input =>
        let next := step F actual (asInput input)
        let outcome := if StrategyAnswer.outcomeIsRefusal answer input then Outcome.refused else .finished
        if next.outcome != outcome then some [input] else
          (compareHistories F remaining next.state (StrategyAnswer.step answer input)).map (input :: ·)

def firstMismatch (depth : Nat) : Option (List StrategyAnswer.Input) :=
  match compile authored with
  | .error _ => some []
  | .ok compiled =>
    let first := step compiled.form {} initial
    if first.isFinished then compareHistories compiled.form depth first.state StrategyAnswer.loaded
    else some []

def cases : Nat := StrategyAnswer.inputs.length ^ 3

end AutomatonModel.Schema.StrategyExhaust
