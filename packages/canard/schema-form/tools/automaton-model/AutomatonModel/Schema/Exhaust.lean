import AutomatonModel.Schema.AnswerSheet
import AutomatonModel.Schema.Scenes

namespace AutomatonModel.Schema.Exhaust
open Engine AnswerSheet Hard

private def columns (rank : Nat) (facet : Facet) (reverseKeys : Bool) : Authored :=
  let formula := if facet.derives then
    some (some ⟨[by_ "q"], give fun reads => Int.ofNat (rank + 1) * int (reads.headD none)⟩) else none
  let gate : Present Predicate := if facet.gates then
    some (some ([by_ "allow"], fun r => isOn (r.headD none))) else none
  let explicit := if rank == 1 then [Keyword.type [.number]] else []
  let initial := if facet.defaults then [Keyword.default (some (num (10 * Int.ofNat rank)))] else []
  let keys := explicit ++ initial ++ [Keyword.controls { active := gate, derived := formula }]
  .schema (if reverseKeys then keys.reverse else keys)

private def authored (scenario : Scenario) (reverseKeys : Bool) : Authored :=
  let branch := fun rank facet => Authored.schema [.properties [("v", columns rank facet reverseKeys)]]
  let keys := [
    Keyword.type [.object],
    .properties [("on", Scenes.scalar .boolean), ("allow", Scenes.scalar .boolean),
      ("q", Scenes.scalar .number), ("v", columns 1 scenario.base reverseKeys)],
    .if_ Scenes.onRoot, .then_ (branch 2 scenario.yes), .else_ (branch 3 scenario.no)]
  .schema (if reverseKeys then keys.reverse else keys)

private def input : Move → Input
  | .choose value => .write (at_ "on") (bool value)
  | .allow value => .write (at_ "allow") (bool value)
  | .seed value => .write (at_ "q") (num value)
  | .write value => .write (at_ "v") (num value)

private def opening (provided : Bool) : Input :=
  Scenes.load ([("on", bool false), ("allow", bool true), ("q", num 4)] ++
    if provided then [("v", num 91)] else [])

private def actual (form : Form) (state : State) : Bool × Option Int :=
  let visible := state.live.any (·.slot == at_ "v")
  let number := (show_ form state).bind (·.lookup "/v") |>.bind fun value =>
    match value with | .num number => some number | _ => none
  (visible, number)

private def compareHistories (form : Form) (scenario : Scenario) (s : State) (m : Model) : Nat → Bool
  | 0 => actual form s == m.output
  | n + 1 => actual form s == m.output && moves.all fun move =>
    let result := step form s (input move)
    result.isFinished && compareHistories form scenario result.state (advance scenario m move) n

def failingScenario (depth : Nat) : Option Nat :=
  (scenarios.zipIdx.find? fun (scenario, _) => !([false, true].all fun reverseKeys =>
    match compile (authored scenario reverseKeys) with
    | .error _ => false
    | .ok c => [false, true].all fun provided =>
      let result := step c.form {} (opening provided)
      result.isFinished && compareHistories c.form scenario result.state (initially scenario provided) depth)).map Prod.snd

def agrees (depth : Nat) : Bool :=
  (failingScenario depth).isNone

end AutomatonModel.Schema.Exhaust
