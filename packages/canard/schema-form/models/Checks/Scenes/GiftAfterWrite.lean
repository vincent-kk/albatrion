import Checks.Recurrence.AfterWrite.Protection
import Checks.Scenes.Gift

namespace Checks.Scenes.GiftAfterWrite

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite
open Gift (count wrap gift rule onValue)

private def gate : Unary Nat Bool := ⟨wrap, fun v => decide (v = some onValue)⟩
def g : Schema Nat :=
  ⟨rule, Object.empty.write count (some gate), Object.empty, (Gift.graph false).handlers⟩

abbrev S := State g
def enabled (s : S) := active g.gates s.flags count
def cell (s : S) := (current g s).derived.read s.data.core.fields

-- No seed parameter in the wave. The gate and the handler share Gift.js.
def wave (d : Option Nat) (s : S) :=
  Protection.onEntry count (d.map Value.number) s (step g s)

def start (seed : Option Nat) := initial g (Gift.input seed)
def offered (seed : Option Nat) := step g (start seed)
def opened (d seed : Option Nat) := wave d (start seed)
def edit (d seed : Option Nat) := setValue g (opened d seed) gift (.number 2)

private theorem flags {s t : S} (same : enabled s = enabled t) : s.flags = t.flags := by
  funext k h
  have key : k = count := by
    apply Decidable.byContradiction
    intro ne
    have atKey : g.gates.read k = some (g.gates.value k h) := by simp [Object.read, h]
    simp [g, Object.read_write_at, ne] at atKey
  subst k
  exact same

private theorem current_eq (s : S) : current g s = Gift.graph (enabled s) := by
  have same : active g.gates s.flags = fun k => if k = count then enabled s else true := by
    funext k
    by_cases eq : k = count
    · subst k; simp [enabled]
    have missing : g.gates.has k = false := by
      have h : g.gates.read k = none := by simp [g, Object.read_write_at, eq]
      rw [← Object.isSome_read, h]
      rfl
    simp [active, missing, eq]
  unfold current
  rw [same]
  rfl

variable (d seed : Option Nat)

theorem proposal :
    (offered seed).data = Gift.proposal d seed (Gift.load seed) := by
  change Inject.Ordered.step (current g (start seed)) (Gift.load seed) = _
  rw [current_eq, Gift.ordinaryProposal]
  rfl

theorem activation :
    enabled (start seed) = false ∧ enabled (offered seed) = true ∧
    (start seed).data.core.fields.read count = seed.map Value.number ∧
    (offered seed).data.core.fields.read count = some (.number 2) := by
  refine ⟨rfl, rfl, ?_, ?_⟩
  · cases seed <;> rfl
  · rw [proposal none seed]
    exact (Gift.opens none seed).2.2.2.2.1

theorem untouched_iff :
    (offered seed).data.core.fields.read count = (start seed).data.core.fields.read count ↔
      seed = some 2 := by
  obtain ⟨_, _, raw, proposed⟩ := activation seed
  rw [proposed, raw]
  cases seed <;> simp [eq_comm]

theorem original :
    (opened d seed).data.core.fields.read count = (seed <|> d <|> some 2).map Value.number := by
  obtain ⟨off, on, raw, offer⟩ := activation seed
  unfold enabled at off on
  change (Protection.onEntry count (d.map Value.number) (start seed)
    (offered seed)).data.core.fields.read count = _
  simp only [Protection.onEntry, First.read_view, Protection.selected, First.read_select,
    Derived.Schema.read, current, on, off, Object.read_write, raw, offer]
  cases seed <;> cases d <;> rfl

theorem priority :
    cell (opened d seed) count = (seed <|> d <|> some 2) := by
  change observedNumber rule (enabled (offered seed))
    ((opened d seed).data.core.fields.read count) = _
  rw [original, (activation seed).2.1]
  cases seed <;> cases d <;> rfl

private theorem giftOriginal :
    (Gift.entry d seed).core.fields.read count = (seed <|> d <|> some 2).map Value.number := by
  cases seed <;> cases d <;> rfl

private theorem agreeFields :
    (opened d seed).data.core.fields = (Gift.entry d seed).core.fields := by
  apply Object.ext
  intro k
  by_cases hc : k = count
  · subst k
    exact (original d seed).trans (giftOriginal d seed).symm
  have other := Protection.outside count (d.map Value.number) (start seed) (offered seed) k hc
  have same := congrArg (fun t => t.core.fields.read k) (proposal d seed)
  exact other.trans (same.trans (Gift.entryOther d seed k hc).symm)

private theorem agreeLast :
    (opened d seed).data.core.last = (Gift.entry d seed).core.last := by
  apply Object.ext
  intro k
  exact Eq.trans (b := none) rfl rfl

private theorem agreePrevious :
    (opened d seed).data.previous = (Gift.entry d seed).previous :=
  Eq.trans (b := [some 1]) rfl rfl

theorem entered : enabled (opened d seed) = true := rfl

-- Agreement includes all keys and both histories.
theorem agrees : (opened d seed).data = Gift.entry d seed :=
  Gift.sameState (opened d seed).data (Gift.entry d seed)
    (agreeFields d seed) (agreeLast d seed) (agreePrevious d seed)

-- Even retaining the explicit flags cannot recover an overwritten original.
theorem sameProposal : offered seed = offered none := by
  have data : (offered seed).data = (offered none).data :=
    (proposal (some 3) seed).trans
      ((Gift.sameProposal seed).trans (proposal (some 3) none).symm)
  have structureEq := flags (s := offered seed) (t := offered none)
    ((activation seed).2.1.trans (activation none).2.1.symm)
  change (⟨(offered seed).data, (offered seed).flags⟩ : S) = offered none
  rw [data, structureEq]

theorem sameReadings : cell (start seed) = cell (start none) := by
  unfold cell
  rw [current_eq, current_eq, (activation seed).1, (activation none).1]
  apply Derived.read_eq_of_active_eq
  intro k active
  have ne : k ≠ count := by
    intro eq
    subst k
    contradiction
  change (Gift.load seed).core.fields.read k = (Gift.load none).core.fields.read k
  simp only [Gift.load, Gift.input, Inject.Ordered.initial, Derived.initial,
    Input.read_overwrite_object, Object.read_write_of_ne _ _ _ ne]

theorem insufficient :
    ¬ ∃ recover : (String → Option Nat) → S → Option Nat, ∀ x,
      recover (cell (start x)) (offered x) = cell (opened (some 3) x) count := by
  rintro ⟨recover, all⟩
  have eq := all (some 2)
  rw [sameReadings, sameProposal, all none, priority, priority] at eq
  contradiction

theorem unprotected (n : Nat) :
    cell (Entry.complete count (.number n) (some (start seed)) (offered seed)) count =
      some 2 := by
  cases seed <;> rfl

private theorem stable {s : S} (on : enabled s = true)
    (wrapped : s.data.core.fields.read wrap = some (.number 1))
    (idle : Inject.Ordered.step (Gift.graph true) s.data = s.data) :
    step g s = s := by
  rw [step, current_eq, on, idle]
  have still : enabled (finish g s.flags s.data) = true := by
    change decide (numericReading rule (s.data.core.fields.read wrap) = some 1) = true
    rw [wrapped]
    rfl
  have same := flags (s := finish g s.flags s.data) (t := s) (still.trans on.symm)
  exact congrArg (State.mk s.data) same

theorem release : step g (opened d seed) = opened d seed := by
  apply stable (entered d seed) rfl
  rw [agrees]
  exact Gift.release d seed

theorem firstFixed :
    opened d seed ≠ start seed ∧ wave d (opened d seed) = opened d seed := by
  refine ⟨?_, (Protection.fixed_iff _ _ _ _).mpr (release d seed)⟩
  intro eq
  have clash := congrArg enabled eq
  rw [entered, (activation seed).1] at clash
  contradiction

private theorem editData : (edit d seed).data = Gift.edit d seed := by
  change Inject.Ordered.State.mk (Derived.setValue (opened d seed).data.core gift (.number 2))
    (opened d seed).data.previous = _
  rw [agrees]
  rfl

theorem nextData : (step g (edit d seed)).data = Gift.later d seed := by
  change Inject.Ordered.step (current g (edit d seed)) (edit d seed).data = _
  rw [current_eq, editData]
  rfl

theorem nextInput :
    step g (edit d seed) ≠ edit d seed ∧
    cell (step g (edit d seed)) count = some 2 ∧
    step g (step g (edit d seed)) = step g (edit d seed) := by
  obtain ⟨_, _, _, diff, done⟩ := Gift.nextInput d seed
  refine ⟨?_, rfl, stable rfl rfl ?_⟩
  · intro eq
    apply diff
    rw [← nextData, ← editData, eq]
  · rw [nextData]
    exact done

#print axioms activation
#print axioms proposal
#print axioms untouched_iff
#print axioms original
#print axioms priority
#print axioms entered
#print axioms agrees
#print axioms sameProposal
#print axioms sameReadings
#print axioms insufficient
#print axioms unprotected
#print axioms release
#print axioms firstFixed
#print axioms nextData
#print axioms nextInput

private def display (x : Option Nat) := (x.map toString).getD "undefined"

private def row (label : String) (i : Nat) (s : S) (old : Inject.Ordered.State Nat) :=
  let showKey := fun k => display (cell s k)
  let request := fun k =>
    let batch := (Inject.Ordered.batches (current g s) s.data).head?
    ((batch.bind (·.read k)).map fun raw => display (numericReading rule raw)).getD "-"
  let last := (s.data.previous.head?.map display).getD "-"
  let raw := display (numericReading rule (s.data.core.fields.read count))
  "| " ++ String.intercalate " | " [label, toString i, showKey gift, showKey wrap,
    toString (enabled s), raw, showKey count, display (Gift.read old count),
    last, request wrap, request count] ++ " |"

private def rows (d seed : Option Nat) :=
  let label := "default " ++ display d ++ ", initial " ++ display seed
  [row label 0 (start seed) (Gift.load seed), row "" 1 (opened d seed) (Gift.entry d seed)]

#eval IO.println (
  let header := ["input", "wave", "gift", "wrap", "active", "stored count", "count",
    "Gift count", "last gift", "write wrap", "write count"]
  let next := edit (some 3) none
  String.intercalate "\n" (
    ["| " ++ String.intercalate " | " header ++ " |",
     "| " ++ String.intercalate " | " (header.map fun _ => "---") ++ " |"] ++
    rows (some 3) none ++
    [row "gift.setValue(2)" 0 next (Gift.edit (some 3) none),
     row "" 1 (step g next) (Gift.later (some 3) none)] ++
    rows (some 3) (some 2) ++ rows (some 3) (some 7) ++ rows none none ++ rows none (some 7)))

-- Compare the proposed write as an external input with protected entry.
private def compareRow (d seed : Option Nat) :=
  let proposal := offered seed
  let plain := match d with
    | none => proposal
    | some n => Entry.complete count (.number n) (some (start seed)) proposal
  let showCount := fun s => display (cell s count)
  "| " ++ String.intercalate " | " [display seed, display d, showCount (start seed),
    showCount proposal, showCount plain, showCount (opened d seed),
    showCount (step g (edit d seed))] ++ " |"

#eval IO.println (String.intercalate "\n" [
  "| initial | default | before | proposal | external | protected | after gift.setValue(2) |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  compareRow (some 3) none, compareRow (some 3) (some 2), compareRow (some 3) (some 7),
  compareRow none none, compareRow none (some 7)])

end Checks.Scenes.GiftAfterWrite
