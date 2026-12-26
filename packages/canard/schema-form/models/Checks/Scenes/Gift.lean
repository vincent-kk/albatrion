import Checks.Recurrence.Fragments.First.Laws
import Wave.Schema.Controls.Laws
import Wave.Algebra.Input.Laws
import Checks.Schema.Field

namespace Checks.Scenes.Gift

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Wave.Recurrence.Inject.Ordered (State)

def gift := "gift"
def wrap := "wrap"
def count := "count"
def onValue := 1
private def amount := 2
private def fallback := 3
def rule := Checks.Schema.Field.numeric
private def num (n : Nat) := some (Value.number n)

private def enabled (fields : Fields Nat) :=
  decide (numericReading rule (fields.read wrap) = some onValue)

def graph (active : Bool) : Inject.Ordered.Schema Nat where
  derived := { rule, formulas := Object.empty, active := fun k => if k = count then active else true }
  handlers := [⟨gift, fun _ _ =>
    (Object.empty.write wrap (some (num onValue))).write count (some (num amount))⟩]

#guard (include_str "Gift.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ gift ++ ": {",
  "      type: 'number',",
  "      controls: { inject: () => ({ '../" ++ wrap ++ "': " ++ toString onValue ++
    ", '../" ++ count ++ "': " ++ toString amount ++ " }) }",
  "    },",
  "    " ++ wrap ++ ": { type: 'number' },",
  "    " ++ count ++ ": {",
  "      type: 'number',",
  "      default: " ++ toString fallback ++ ",",
  "      controls: { active: '../" ++ wrap ++ " === " ++ toString onValue ++ "' }",
  "    }",
  "  }",
  "}", ""]

def input (seed : Option Nat) : Object String (Input Nat) :=
  (Object.empty.write gift (some (.number 1))).write count (seed.map Input.number)

def load (seed : Option Nat) : State Nat := Inject.Ordered.initial (input seed)

-- In this initialization every active field is making its first appearance.
-- The absent wrap has no default, so the view cannot change the gate.
private def supplied (d seed : Option Nat) (active : Bool) :=
  let original := (load seed).core.fields
  original.write count (Lifecycle.start rule active (d.map Value.number) (original.read count))

private def chosen (d seed : Option Nat) (active : Bool) :=
  First.select (graph active).derived (fun _ => true) (supplied d seed active)

def proposal (d seed : Option Nat) (s : State Nat) :=
  let active := enabled s.core.fields
  First.step (graph active) (chosen d seed active) s

-- Only this view reaches the next wave. The proposal is not a second input.
private def advance (d seed : Option Nat) (s : State Nat) :=
  let t := proposal d seed s
  First.view (chosen d seed (enabled t.core.fields)) t

def entry (d seed : Option Nat) := advance d seed (load seed)
def read (s : State Nat) := (graph (enabled s.core.fields)).derived.read s.core.fields
private def request (s : State Nat) (k : String) :=
  (Inject.Ordered.batches (graph (enabled s.core.fields)) s).head?.bind (·.read k)

section
variable (d seed : Option Nat)

theorem opens :
    enabled (load seed).core.fields = false ∧ read (load seed) count = none ∧
    request (load seed) wrap = some (num 1) ∧ request (load seed) count = some (num 2) ∧
    (proposal d seed (load seed)).core.fields.read count = num 2 ∧
    enabled (proposal d seed (load seed)).core.fields = true ∧
    enabled (entry d seed).core.fields = true := by
  refine ⟨rfl, rfl, rfl, rfl, ?_, rfl, rfl⟩
  cases seed <;> rfl

theorem priority : read (entry d seed) count = (seed <|> d <|> some 2) := by
  have original : (supplied d seed true).read count =
      Lifecycle.start rule true (d.map Value.number) ((load seed).core.fields.read count) := by
    simp [supplied]
  change (graph true).derived.read
    (First.view (chosen d seed true) (proposal d seed (load seed))).core.fields count = _
  rw [chosen, First.read_on_entry _ _ _ _ _ rfl rfl _ _ original]
  cases seed <;> cases d <;> rfl

-- Giving the injection result to the external-write rule loses the distinction.
theorem asExternalInput :
    let original := (load seed).core.fields
    let proposed := (proposal d seed (load seed)).core.fields
    numericReading rule ((reconcile rule count enabled (d.map Value.number)
      original proposed).read count) = some 2 := by
  cases seed <;> rfl

theorem release : Inject.Ordered.step (graph true) (entry d seed) = entry d seed := by
  refine (Inject.Ordered.fixed_iff _ _).mpr ⟨(Derived.fixed_iff _ _).mpr ?_, rfl⟩
  apply Object.ext
  intro k
  rfl

theorem firstFixed :
    entry d seed ≠ load seed ∧ advance d seed (entry d seed) = entry d seed := by
  constructor
  · intro eq
    have h := congrArg State.previous eq
    change [some 1] = ([] : List (Option Nat)) at h
    cases h
  · have stable : First.view (chosen d seed true) (entry d seed) = entry d seed :=
      First.view_idempotent _ _
    have fixed : proposal d seed (entry d seed) = entry d seed :=
      (First.fixed_iff _ _ _).mpr ⟨stable, release d seed⟩
    unfold advance
    rw [fixed]
    exact stable

def edit :=
  let s := entry d seed
  {s with core := Derived.setValue s.core gift (.number 2)}

def later := Inject.Ordered.step (graph true) (edit d seed)

theorem nextInput :
    read (edit d seed) count = (seed <|> d <|> some 2) ∧
    request (edit d seed) count = some (num 2) ∧
    read (later d seed) count = some 2 ∧ later d seed ≠ edit d seed ∧
    Inject.Ordered.step (graph true) (later d seed) = later d seed := by
  refine ⟨?_, rfl, rfl, ?_, ?_⟩
  · cases seed <;> cases d <;> rfl
  · intro eq
    have h := congrArg State.previous eq
    change [some 2] = [some 1] at h
    contradiction
  · refine (Inject.Ordered.fixed_iff _ _).mpr ⟨(Derived.fixed_iff _ _).mpr ?_, rfl⟩
    apply Object.ext
    intro k
    rfl

end

theorem sameState (a b : State Nat) (fields : a.core.fields = b.core.fields)
    (last : a.core.last = b.core.last) (previous : a.previous = b.previous) : a = b := by
  obtain ⟨⟨_, _⟩, _⟩ := a
  obtain ⟨⟨_, _⟩, _⟩ := b
  simp_all

-- At load only gift is readable. Its value is preserved by the handler.
-- The two protective views in the original proposal are therefore redundant.
theorem ordinaryProposal (d seed : Option Nat) :
    proposal d seed (load seed) = Inject.Ordered.step (graph false) (load seed) := by
  have before : First.view (chosen d seed false) (load seed) = load seed := by
    simp only [chosen, supplied, Lifecycle.start_frozen, Object.write_read, First.view_select_self]
  change First.step (graph false) (chosen d seed false) (load seed) = _
  rw [First.step, before]
  refine sameState _ _ ?_ rfl rfl
  apply Object.ext
  intro k
  by_cases hg : k = gift
  · subst k; exact Eq.trans (b := num 1) rfl rfl
  rw [First.read_view]
  have skip : (chosen d seed false).read k = none := by
    by_cases hc : k = count
    · subst k; cases seed <;> rfl
    simp [chosen, First.read_select, supplied, Object.read_write_at, hc, load, input,
      Inject.Ordered.initial, Derived.initial, Input.read_overwrite_object, hg]
  rw [skip]
  rfl

theorem entryOther (d seed : Option Nat) (k : String) (hc : k ≠ count) :
    (entry d seed).core.fields.read k = (proposal d seed (load seed)).core.fields.read k := by
  by_cases hg : k = gift
  · subst k; exact Eq.trans (b := num 1) rfl rfl
  unfold entry advance
  rw [First.read_view]
  simp [chosen, First.read_select, supplied, Object.read_write_at, hc, load, input,
    Inject.Ordered.initial, Derived.initial, Input.read_overwrite_object, hg]

#print axioms ordinaryProposal
#print axioms entryOther

-- Even the observation histories agree once the injection has been applied.
theorem sameProposal (seed : Option Nat) :
    proposal (some fallback) seed (load seed) =
      proposal (some fallback) none (load none) := by
  let p := fun x => proposal (some fallback) x (load x)
  have other (x : Option Nat) (k : String) (hg : k ≠ gift) (hw : k ≠ wrap) (hc : k ≠ count) :
      (p x).core.fields.read k = none := by
    let keep := chosen (some fallback) x false
    let s := First.view keep (load x)
    have absent : (load x).core.fields.read k = none := by
      simp [load, input, Inject.Ordered.initial, Derived.initial, Input.read_overwrite_object,
        Object.read_write_at, hg, hc]
    have skip : keep.read k = none := by
      simp [keep, chosen, First.read_select, supplied, Object.read_write_at, hc, absent]
    have noWrite : ∀ b ∈ Inject.Ordered.batches (graph false) s, b.read k = none := by
      change ∀ b ∈ [(Object.empty.write wrap (some (num onValue))).write count (some (num amount))],
        b.read k = none
      simp [Object.read_write_at, hw, hc]
    change (First.view keep (Inject.Ordered.step (graph false) s)).core.fields.read k = none
    rw [First.read_view, skip, Inject.Ordered.no_injection _ _ _ noWrite]
    have noFormula : Derived.request (graph false).derived s.core k = none := rfl
    have missing : s.core.fields.read k = none := by
      rw [show s = First.view keep (load x) from rfl, First.read_view, skip, absent]
      rfl
    rw [noFormula, missing]
    rfl
  have same : (p seed).core.fields = (p none).core.fields := by
    apply Object.ext
    intro k
    by_cases hg : k = gift
    · subst k
      exact Eq.trans (b := num 1) rfl rfl
    by_cases hw : k = wrap
    · subst k
      exact Eq.trans (b := num 1) rfl rfl
    by_cases hc : k = count
    · subst k
      exact ((opens (some fallback) seed).2.2.2.2.1).trans
        (opens (some fallback) none).2.2.2.2.1.symm
    rw [other seed k hg hw hc, other none k hg hw hc]
  have last : (p seed).core.last = (p none).core.last := by
    apply Object.ext
    intro k
    exact Eq.trans (b := none) rfl rfl
  exact sameState (p seed) (p none) same last (Eq.trans (b := [some 1]) rfl rfl)

theorem proposalInsufficient :
    ¬ ∃ resolve : State Nat → Option Nat, ∀ seed,
      resolve (proposal (some fallback) seed (load seed)) = read (entry (some fallback) seed) count := by
  rintro ⟨resolve, all⟩
  have h := all (some 2)
  rw [sameProposal, all none, priority, priority] at h
  change (some 3 : Option Nat) = some 2 at h
  contradiction

#print axioms opens
#print axioms priority
#print axioms asExternalInput
#print axioms firstFixed
#print axioms release
#print axioms nextInput
#print axioms sameProposal
#print axioms proposalInsufficient

private def display (v : Option Nat) := (v.map toString).getD "undefined"

private def row (label : String) (wave : Nat) (s : State Nat) :=
  let cell := fun k => display (read s k)
  let target := if enabled s.core.fields then cell count else "inactive"
  let prior := (s.previous.head?.map display).getD "-"
  let write := fun k => ((request s k).map fun v => display (numericReading rule v)).getD "-"
  "| " ++ String.intercalate " | " [label, toString wave, cell gift, cell wrap, target,
    prior, write wrap, write count] ++ " |"

private def rows (d seed : Option Nat) :=
  let label := ((d.map fun n => "default " ++ toString n).getD "no default") ++
    ", {gift: 1" ++ ((seed.map fun n => ", count: " ++ toString n).getD "") ++ "}"
  [row label 0 (load seed), row "" 1 (entry d seed)]

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | gift | wrap | count | last inject gift | inject wrap | inject count |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows (some fallback) none ++
  [row "gift.setValue(2)" 0 (edit (some fallback) none), row "" 1 (later (some fallback) none)] ++
  rows (some fallback) (some 2) ++ rows (some fallback) (some 7) ++ rows none none))

end Checks.Scenes.Gift
