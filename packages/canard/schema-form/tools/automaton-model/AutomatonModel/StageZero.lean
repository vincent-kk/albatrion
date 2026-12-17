import AutomatonModel.Engine.SettlementProofs
import AutomatonModel.Hard

namespace AutomatonModel.StageZero
open Shape (Slot)
open Engine Hard

private def nestedPath (depth : Nat) : Pattern := List.replicate depth (.name "a")

private def deep : Form := ⟨(List.range 8).map fun depth =>
  { pattern := nestedPath depth, kind := if depth == 7 then .number else .object }, 64, [], false⟩

#guard (deep.places {}).map List.length == some 8

example : deep.WellFormed := by decide

example : ¬ (form [field "x" .union]).WellFormed := by decide

example : ¬ (form [
    { pattern := [.name "x", .item], kind := .number },
    field "x" .array]).WellFormed := by decide

example : deep.expand {} (fun _ _ => true) (deep.depth + 1) .root [] = deep.expand {} (fun _ _ => true) (deep.depth + 1 + 9) .root [] :=
  deep.expand_enough {} (fun _ _ => true) _ _ _ _ (by simp)

private def link (key target : String) : Declaration :=
  field key .number [] (some ([by_ target], fun _ => true))

private def gateChain : Form := form [
  link "a" "b", link "b" "c", link "c" "d", link "d" "e", link "e" "f",
  field "f" .number [] (some ([by_ "a", .context "tick"], fun _ => true))]

private def ticked : State :=
  play gateChain [.load (.obj [("f", num 9)]), .context "tick" (.num 1)]

#guard ticked.clock == 2
#guard gateChain.project ticked == ticked.live

example : gateChain.WellFormed := by decide

private def scalarForm : Form := form [field "x" .number]
private def loadedScalar : State := (step scalarForm {} (.load (.obj [("x", num 1)]))).state

example : ({} : State).Valid := State.initial_valid

example : loadedScalar.Valid := step_valid _ _ _ State.initial_valid

example : ((loadedScalar.claim (at_ "x") (.scalar (some (.num 8)))
    (loadedScalar.clock + 1) 0).cell (at_ "x")).map (fun c => (c.content, c.cause, c.wave)) =
    some (.scalar (some (.num 8)), loadedScalar.clock + 1, 0) :=
  (input_stands _ _ _ (step_valid _ _ _ State.initial_valid)).1

#guard ((loadedScalar.place scalarForm (.write (at_ "x") (num 8))).cell (at_ "x")).map Cell.content ==
  some (.scalar (some (.num 8)))

private def rowState : State := (step rows {} two).state

example : rowState.Valid := step_valid _ _ _ State.initial_valid

#guard rowState.place rows (.insert (at_ "rows") 8 (num 7)) == rowState
#guard rowState.place rows (.remove (at_ "rows") 8) == rowState
#guard loadedScalar.place scalarForm (.insert (at_ "x") 0 (num 7)) == loadedScalar
#guard (step rows rowState (.insert (at_ "rows") 8 (num 7))).state == rowState

private def hiddenRow : State :=
  (step rows {} (.load (.obj [("rows", .arr [.obj [("v", num 9)]])]))).state

#guard (hiddenRow.cell (inRow 0 "v")).isSome
#guard ((hiddenRow.place rows (.write (at_ "rows") (.arr []))).cell (inRow 0 "v")).isNone

example : ¬ (form [field "x" .number] 0).WellFormed := by decide

private def failing : Form := circle (fun x => 1 - x)
private def previous : State := play failing (turnOn.take 1)
private def attempt : Input := .write (at_ "on") (bool true)
private def failed : Result := step failing previous attempt

#guard failed.outcome == .failed
#guard failed.state == previous
example : failed.state.Valid :=
  step_valid _ _ _ (play_valid _ _ _ State.initial_valid)

example (h : failed.outcome = .failed) : failed.state = previous ∧ failed.log = [] :=
  failure_keeps_state failing previous attempt h

private def arrayOrScalar : Form := form [
  field "toggle" .boolean,
  field "x" .array [] (some ([by_ "toggle"], fun r => !isOn (r.headD none))),
  field "x" .string [] (some ([by_ "toggle"], fun r => isOn (r.headD none))),
  { pattern := [.name "x", .item], kind := .number }]

private def member : Slot := .item (at_ "x") 0
private def arraySource : State :=
  (step arrayOrScalar {} (.load (.obj [("x", .arr [num 1])]))).state
private def proposed : State := arraySource.place arrayOrScalar (.write (at_ "toggle") (bool true))

example : proposed.Valid := State.place_valid _ _ _ (step_valid _ _ _ State.initial_valid)

#guard (proposed.cell member).isSome
#guard (arrayOrScalar.places proposed).any (fun places =>
  (proposed.commit places).cell member == none &&
  ((proposed.commit places).cell (at_ "toggle")).map Cell.content ==
    (proposed.cell (at_ "toggle")).map Cell.content)

example (places : List Place) (new : Cell) (hit : (proposed.commit places).cell (at_ "toggle") = some new) :
    ∃ old, proposed.cell (at_ "toggle") = some old ∧
      new.content = old.content ∧ new.cause = old.cause ∧ new.wave = old.wave ∧ old.cause ≤ proposed.clock :=
  (commit_discards_only_replaced _ _ (State.place_valid _ _ _
    (step_valid _ _ _ State.initial_valid))).2 _ _ hit

/-- A numeric field can hold an unaccepted array source. Array verbs require the published array place. -/
private def misfitArray : State :=
  (step scalarForm {} (.load (.obj [("x", .arr [num 1])]))).state

#guard misfitArray.live.any (fun p => p.slot == at_ "x" && p.accepted == [.number])
#guard ((misfitArray.members (at_ "x"))[0]?) == some 0
#guard (misfitArray.held member).isSome

#guard (step scalarForm misfitArray (.remove (at_ "x") 0)).outcome == .refused
#guard (step scalarForm misfitArray (.remove (at_ "x") 0)).state == misfitArray

#guard ((rowState.place rows (.remove (at_ "rows") 0)).held (inRow 0 "qty")).isNone

example : ∀ (s : State), s.isOpen = true → s.isArrayPlace (at_ "rows") = true →
    (s.members (at_ "rows"))[0]? = some 0 →
    (s.place rows (.remove (at_ "rows") 0)).held (inRow 0 "qty") = none := by
  intro s opened array member
  rw [remove_exact rows s (at_ "rows") (inRow 0 "qty") 0 0 opened array member (by decide)]
  rfl

end AutomatonModel.StageZero
