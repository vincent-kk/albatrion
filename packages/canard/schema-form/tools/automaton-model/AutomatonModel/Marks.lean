import AutomatonModel.Hard

/-!
Edited and Touched beside the values, in one state and one step. The calculation receives the values
alone, so `marks_do_not_reach_values` holds by the shape of the step and needs no argument.
-/

namespace AutomatonModel.Marks
open Shape (Slot)
open Engine

structure Mark where
  isEdited : Bool := false
  isTouched : Bool := false
  deriving DecidableEq, Repr

structure Whole where
  core : State := {}
  marks : List (Slot × Mark) := []
  /-- Places whose `resetInteraction` condition held at the last finished operation. -/
  resetting : List Slot := []
  deriving DecidableEq, Repr

inductive Act where
  | input (i : Input)
  | mark (slot : Slot) (m : Mark)

/-- Judge a condition of a place's selected declarations. -/
def holdsAt (F : Form) (s : State) (p : Place)
    (condition : Declaration → Option (List Ref × (List Reading → Bool))) : Bool :=
  p.selected.any fun d => ((F.declarations[d]?).bind condition).any fun (reads, test) =>
    test (reads.map (s.read s.live p.slot))

/-- Marks end with their place, when it starts anew, and when the reset condition turns true. -/
def Whole.step (F : Form) (w : Whole) : Act → Whole
  | .mark slot m => if w.core.live.any (·.slot == slot)
    then { w with marks := (slot, m) :: w.marks.filter (·.1 != slot) } else w
  | .input i =>
    let r := Engine.step F w.core i
    if !r.isFinished then { w with core := r.state }
    else
      let s := r.state
      let resetting := (s.live.filter fun p =>
        if (F.settingWinner p.selected .resetInteraction).any (fun id =>
          (F.declarations[id]?).any (·.origin.isSome)) then
          let next := (F.settingWinner p.selected .resetInteraction).bind (F.declarations[·]?)
          (next.bind (·.resetInteraction)).any (fun (reads, test) => test (reads.map (s.read s.live p.slot)))
        else holdsAt F s p (·.resetInteraction)).map (·.slot)
      let isSame := fun slot => !i.isLoad && s.live.any fun p => p.slot == slot &&
        w.core.live.any fun q => q.slot == slot && q.kind == p.kind && q.pattern == p.pattern
      { core := s, resetting
        marks := w.marks.filter fun (slot, _) =>
          isSame slot && !(resetting.contains slot && !w.resetting.contains slot) }

private def flagSetting : Flag → SettingKey
  | .visible => .visible
  | .readOnly => .readOnly
  | .disabled => .disabled

/-- Compiled controls are read from the facet that decides the flag. -/
def flag (F : Form) (s : State) (p : Place) (f : Flag) : Bool :=
  let winner := F.settingWinner p.selected (flagSetting f)
  let deciding := winner.bind (F.declarations[·]?)
  let selected := if deciding.any (·.origin.isSome) then winner.toList else p.selected
  let results := selected.flatMap fun d => (((F.declarations[d]?).map (·.flags)).getD []).filterMap
    fun (key, reads, test) => if key == f then some (test (reads.map (s.read s.live p.slot))) else none
  if f == .visible then results.all id else results.any id

/-- Whatever the marks are, the values and the outcome are those of the calculation alone. -/
theorem marks_do_not_reach_values (F : Form) (w : Whole) (i : Input) :
    (w.step F (.input i)).core = (Engine.step F w.core i).state := by
  unfold Whole.step
  dsimp only
  split <;> rfl

theorem marking_changes_no_value (F : Form) (w : Whole) (slot : Slot) (m : Mark) :
    (w.step F (.mark slot m)).core = w.core := by
  simp only [Whole.step]
  split <;> rfl

open Hard

def run (F : Form) (acts : List Act) : Whole := acts.foldl (fun w a => w.step F a) {}

/-- The mark follows a row that moves, and ends with the row. -/
def typed : List Act := [.input two, .mark (inRow 1 "qty") { isEdited := true }]
#guard (run rows (typed ++ [.input (.insert (at_ "rows") 0 (.obj []))])).marks == [(inRow 1 "qty", { isEdited := true })]
#guard (run rows (typed ++ [.input (.remove (at_ "rows") 1)])).marks == []
#guard (run rows (typed ++ [.input two])).marks == []

/-- `name` loses its marks when `saved` turns true, also when it turns back before anyone looks. -/
def saving : Form := ⟨[{ pattern := [], kind := .object }, field "saved" .boolean,
  { pattern := [.name "name"], kind := .string
    resetInteraction := some ([by_ "saved"], fun r => isOn (r.headD none))
    flags := [(.readOnly, [by_ "saved"], fun r => isOn (r.headD none))] }], 64, [], false⟩
def named : List Act := [.input (.load (.obj [("name", str "Kim")])), .mark (at_ "name") { isTouched := true }]
def save (b : Bool) : Act := .input (.write (at_ "saved") (bool b))
#guard (run saving named).marks.length == 1
#guard (run saving (named ++ [save true, save false])).marks == []
#guard (run saving (named ++ [save true, .mark (at_ "name") { isEdited := true }, save true])).marks.length == 1
#guard ((run saving (named ++ [save true])).core.live.map fun p =>
  flag saving (run saving (named ++ [save true])).core p .readOnly) == [false, false, true]

end AutomatonModel.Marks
