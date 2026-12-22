import Checks.Recurrence.AfterWrite.Continuation
import Checks.Scenes.GiftAfterWrite

namespace Checks.Scenes.DoubleGift

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite
open Gift (count wrap gift rule onValue)

private def amount := 4

def follow : Inject.Handler Nat :=
  ⟨wrap, fun v _ => if v = some onValue then
    Object.empty.write count (some (some (.number amount))) else Object.empty⟩

def g : Schema Nat :=
  {GiftAfterWrite.g with handlers := GiftAfterWrite.g.handlers ++ [follow]}

#guard (include_str "DoubleGift.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ gift ++ ": {",
  "      type: 'number',",
  "      controls: { inject: () => ({ '../" ++ wrap ++ "': " ++ toString onValue ++
    ", '../" ++ count ++ "': 2 }) }",
  "    },",
  "    " ++ wrap ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        inject: value => value === " ++ toString onValue ++ " ? { '../" ++ count ++
    "': " ++ toString amount ++ " } : undefined",
  "      }",
  "    },",
  "    " ++ count ++ ": {",
  "      type: 'number',",
  "      controls: { active: '../" ++ wrap ++ " === " ++ toString onValue ++ "' }",
  "    }",
  "  }",
  "}", ""]

abbrev S := State g
def enabled (s : S) := active g.gates s.flags count
def cell (s : S) := (current g s).derived.read s.data.core.fields

-- Distinguish a handler observing a missing value from a handler that did not fire.
def calls (s : S) :=
  (current g s).handlers.zipIdx.map fun (h, i) =>
    Inject.fires ⟨(current g s).derived, h⟩ ⟨s.data.core, s.data.previous[i]?⟩

def request (s : S) (i : Nat) (k : String) :=
  (Inject.Ordered.batches (current g s) s.data)[i]?.bind (·.read k)

variable (seed : Option Nat)

def start := initial g (Gift.input seed)
def proposed := step g (start seed)
def held := Protection.selected count none (start seed) (proposed seed)
def opened := Protection.onEntry count none (start seed) (proposed seed)
def second := Protection.advance (held seed) (opened seed)

theorem opening :
    enabled (start seed) = false ∧ cell (start seed) count = none ∧
    calls (start seed) = [true, true] ∧
    request (start seed) 0 wrap = some (some (.number 1)) ∧
    request (start seed) 0 count = some (some (.number 2)) ∧
    (Inject.Ordered.batches (current g (start seed)) (start seed).data)[1]? =
      some Object.empty :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem entered : enabled (opened seed) = true := rfl

theorem selected : (held seed).read count = seed.map Value.number := by
  cases seed <;> rfl

theorem entry :
    (opened seed).data.core.fields.read count = (seed <|> some 2).map Value.number ∧
    cell (opened seed) count = (seed <|> some 2) := by
  cases seed <;> exact ⟨rfl, rfl⟩

theorem ready : First.view (held seed) (opened seed).data = (opened seed).data :=
  Protection.entry_aligned _ _ _ _

theorem followUp :
    (opened seed).data.previous = [some 1, none] ∧
    calls (opened seed) = [false, true] ∧
    request (opened seed) 1 count = some (some (.number 4)) :=
  ⟨rfl, rfl, rfl⟩

theorem earlyRelease :
    (step g (opened seed)).data.core.fields.read count = some (.number 4) ∧
    cell (step g (opened seed)) count = some 4 := ⟨rfl, rfl⟩

theorem quiet :
    (second seed).data.previous = [some 1, some 1] ∧
    calls (second seed) = [false, false] := ⟨rfl, rfl⟩

theorem result :
    (second seed).data.core.fields.read count = (seed <|> some 4).map Value.number ∧
    cell (second seed) count = (seed <|> some 4) := by
  have raw := Protection.originals _ _ (ready seed) count
  rw [selected, (earlyRelease seed).1] at raw
  change _ ∧ observedNumber rule (enabled (second seed))
    ((second seed).data.core.fields.read count) = _
  unfold second
  rw [raw]
  cases seed <;> exact ⟨rfl, rfl⟩

private theorem flags {s t : S} (same : enabled s = enabled t) : s.flags = t.flags := by
  funext k h
  have key : k = count := by
    apply Decidable.byContradiction
    intro ne
    have atKey : g.gates.read k = some (g.gates.value k h) := by simp [Object.read, h]
    simp [g, GiftAfterWrite.g, Object.read_write_at, ne] at atKey
  subst k
  exact same

private theorem stable (s : S) (on : enabled s = true)
    (wrapped : s.data.core.fields.read wrap = some (.number 1))
    (observed : s.data.previous = Inject.Ordered.observations (current g s) s.data)
    (last : ∀ k, s.data.core.last.read k = none) : step g s = s := by
  rw [Checks.Recurrence.AfterWrite.fixed_iff]
  refine ⟨?_, ?_, observed⟩
  · have still : enabled (finish g s.flags s.data) = true := by
      change decide (numericReading rule (s.data.core.fields.read wrap) = some 1) = true
      rw [wrapped]
      rfl
    exact flags (s := finish g s.flags s.data) (t := s) (still.trans on.symm)
  · apply Object.ext
    intro k
    exact Eq.trans (b := none) rfl (last k).symm

theorem release : step g (second seed) = second seed :=
  stable _ rfl rfl (Eq.trans (b := [some 1, some 1]) rfl rfl) (fun _ => rfl)

theorem firstFixed :
    opened seed ≠ start seed ∧ second seed ≠ opened seed ∧
    Protection.advance (held seed) (second seed) = second seed := by
  refine ⟨?_, ?_, (Protection.advance_fixed_iff _ _).mpr
    ⟨Protection.aligned _ _, release seed⟩⟩
  · intro eq
    have clash : true = false := congrArg enabled eq
    contradiction
  · intro eq
    have clash : [some 1, some 1] = [some 1, none] := congrArg (fun s : S => s.data.previous) eq
    contradiction

-- The second handler issued no request on its first call.
private theorem firstCore :
    (proposed seed).data.core = (GiftAfterWrite.offered seed).data.core := by
  let old := (GiftAfterWrite.offered seed).data.core
  change {old with fields := old.fields.overlay Object.empty} = old
  rw [Object.overlay_empty]

private theorem sameCore :
    (proposed seed).data.core = (GiftAfterWrite.offered none).data.core :=
  (firstCore seed).trans (congrArg (fun t => t.data.core) (GiftAfterWrite.sameProposal seed))

private theorem other (k : String) (ne : k ≠ count) :
    (opened seed).data.core.fields.read k = (GiftAfterWrite.offered none).data.core.fields.read k :=
  (Protection.outside count none (start seed) (proposed seed) k ne).trans
    (congrArg (fun c => c.fields.read k) (sameCore seed))

private theorem last :
    (opened seed).data.core.last = (GiftAfterWrite.offered none).data.core.last := by
  apply Object.ext
  intro k
  exact Eq.trans (b := none) rfl rfl

private theorem stateEq (s t : S) (data : s.data = t.data) (same : enabled s = enabled t) :
    s = t := by
  change (⟨s.data, s.flags⟩ : S) = t
  rw [data, flags same]

private theorem agree (a b : Option Nat) (eq : (a <|> some 2) = (b <|> some 2)) :
    opened a = opened b := by
  refine stateEq _ _ (Gift.sameState _ _ ?_ ((last a).trans (last b).symm)
    ((followUp a).1.trans (followUp b).1.symm)) ((entered a).trans (entered b).symm)
  apply Object.ext
  intro k
  by_cases hc : k = count
  · subst k
    exact (entry a).1.trans ((congrArg (Option.map Value.number) eq).trans (entry b).1.symm)
  exact (other a k hc).trans (other b k hc).symm

theorem sameState : opened (some 2) = opened none := agree _ _ rfl

theorem insufficient :
    ¬ ∃ next : S → Option Nat, ∀ x, next (opened x) = cell (second x) count := by
  rintro ⟨next, all⟩
  have evalNext (x) : next (opened x) = (x <|> some 4) := (all x).trans (result x).2
  have clash : some 2 = some 4 :=
    (evalNext (some 2)).symm.trans ((congrArg next sameState).trans (evalNext none))
  contradiction

-- In this scene a single membership test plus the current original
-- suffices to reconstruct the entire protected map.
theorem recover :
    held seed = Object.empty.write count
      (if (held seed).has count then (opened seed).data.core.fields.read count else none) := by
  apply Object.ext
  intro k
  by_cases hc : k = count
  · subst k
    rw [Object.read_write, ← Object.isSome_read, selected, (entry seed).1]
    cases seed <;> rfl
  simp [held, Protection.selected, First.read_select, Object.read_write_at, hc]

-- Expose only the two facts needed from the previous settlement.
private theorem afterEdit (s : S) (wrapped : s.data.core.fields.read wrap = some (.number 1))
    (observed : s.data.previous = [some 1, some 1]) :
    let edit := setValue g s gift (.number 2)
    let next := step g edit
    calls edit = [true, false] ∧ cell next count = some 2 ∧
      next ≠ edit ∧ step g next = next := by
  let fields := s.data.core.fields.write wrap (some (.number 1))
  let u : S := {s with data := ⟨{s.data.core with fields}, [some 1, some 1]⟩}
  have eq : s = u := by simp [u, fields, ← wrapped, ← observed]
  rw [eq]
  dsimp only
  refine ⟨rfl, rfl, ?_, stable _ rfl rfl
    (Eq.trans (b := [some 2, some 1]) rfl rfl) (fun _ => rfl)⟩
  intro clash
  have diff : [some 2, some 1] = [some 1, some 1] := congrArg (fun s : S => s.data.previous) clash
  contradiction

theorem nextInput :
    let edit := setValue g (second seed) gift (.number 2)
    let next := step g edit
    calls edit = [true, false] ∧ cell next count = some 2 ∧
      next ≠ edit ∧ step g next = next :=
  afterEdit _ rfl (quiet seed).1

#print axioms opening
#print axioms entered
#print axioms selected
#print axioms entry
#print axioms ready
#print axioms followUp
#print axioms earlyRelease
#print axioms quiet
#print axioms result
#print axioms release
#print axioms firstFixed
#print axioms sameState
#print axioms insufficient
#print axioms recover
#print axioms nextInput

private def display (x : Option Nat) := (x.map toString).getD "undefined"

private def row (label : String) (n : Nat) (s : S) :=
  let last := fun i => (s.data.previous[i]?.map display).getD "-"
  let write := fun i k =>
    ((request s i k).map fun raw => display (numericReading rule raw)).getD "-"
  let showKey := fun k => display (cell s k)
  let fired := ((current g s).handlers.zip (calls s)).filterMap fun (h, b) =>
    if b then some h.source else none
  let names := if fired.isEmpty then "-" else String.intercalate ", " fired
  let raw := display (numericReading rule (s.data.core.fields.read count))
  "| " ++ String.intercalate " | " [label, toString n, showKey gift, showKey wrap,
    toString (enabled s), raw, showKey count, last 0, last 1, names,
    write 0 wrap, write 0 count, write 1 count] ++ " |"

private def rows (x : Option Nat) :=
  [row ("initial " ++ display x) 0 (start x), row "" 1 (opened x), row "" 2 (second x)]

#eval IO.println (
  let header := ["input", "wave", "gift", "wrap", "active", "stored count", "count",
    "last gift", "last wrap", "calls", "gift → wrap", "gift → count", "wrap → count"]
  let edit := setValue g (second (some 7)) gift (.number 2)
  String.intercalate "\n" (
    ["| " ++ String.intercalate " | " header ++ " |",
     "| " ++ String.intercalate " | " (header.map fun _ => "---") ++ " |"] ++
    rows (some 7) ++ [row "gift.setValue(2)" 0 edit, row "" 1 (step g edit)] ++
    rows (some 2) ++ rows none))

private def comparison (x : Option Nat) :=
  let showCount := fun s => display (cell s count)
  let edit := setValue g (second x) gift (.number 2)
  "| " ++ String.intercalate " | " [display x, showCount (opened x),
    toString ((held x).has count), showCount (step g (opened x)), showCount (second x),
    showCount (step g (second x)), showCount (step g edit)] ++ " |"

#eval IO.println (String.intercalate "\n" [
  "| initial | S1 | held | S2 if released early | S2 | after release | after gift.setValue(2) |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  comparison (some 7), comparison (some 2), comparison none])

end Checks.Scenes.DoubleGift
