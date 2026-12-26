import Checks.Recurrence.SourceTwice
import Wave.Algebra.Input.Laws

namespace Checks.Scenes.DerivedJoin

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived
open Checks.Recurrence.SourceTwice

def total : Formula Nat where
  sources := ["source", "twice"]
  eval
    | [some x, some y] => some (x + y)
    | _ => none

def graph := form total

#guard (Lean.Json.parse (include_str "DerivedJoin.json")).toOption ==
  some (schema (String.intercalate " + " (total.sources.map fun k => "../" ++ k)))

theorem settles (s : State Nat) : step graph (run graph s 2) = run graph s 2 :=
  Checks.Recurrence.SourceTwice.settles total (by simp [total]) s

private theorem sourceStable (s : State Nat) :
    (step graph s).fields.read "source" = s.fields.read "source" := by
  rw [read_step]
  rfl

-- The direct input cannot change within a wave. Only the indirect input
-- can trigger another request, even when the first wave wrote both targets.
theorem nextRequestIff (s : State Nat) :
    request graph (step graph s) "total" ≠ none ↔
      read total s "twice" ≠ read total (step graph s) "twice" := by
  rw [request_after_step_iff graph s "total" total rfl]
  constructor
  · rintro ⟨key, mem, diff⟩
    simp [total] at mem
    rcases mem with rfl | rfl
    · unfold Wave.Recurrence.Derived.Schema.read at diff
      rw [sourceStable] at diff
      exact (diff rfl).elim
    · exact diff
  · exact fun diff => ⟨"twice", by decide, diff⟩

-- Covers single-field edits and atomic parent writes. The old value of
-- twice need not have been computed: it could have been manually edited.
theorem changedSource (before after : State Nat) (n : Nat)
    (fixed : step graph before = before) (prior : after.last = before.last)
    (now : read total after "source" = some n)
    (changed : read total before "source" ≠ some n) :
    request graph after "total" ≠ none ∧
    (request graph (step graph after) "total" ≠ none ↔
      read total after "twice" ≠ some (n * 2)) := by
  have fire (k : String) (expr : Formula Nat) (atKey : graph.formulas.read k = some expr)
      (uses : "source" ∈ expr.sources) :
      request graph after k = some ((expr.eval (expr.readings (graph.read after.fields))).map
        Value.number) := by
    apply fire_changed graph after k expr before.fields atKey
    · rw [prior, ← (fixed_iff graph before).mp fixed, read_watch, atKey]
      rfl
    · exact ⟨"source", uses, fun eq => changed (eq.trans now)⟩
  constructor
  · rw [fire "total" total rfl (by decide)]
    exact Option.some_ne_none _
  · have result : read total (step graph after) "twice" = some (n * 2) := by
      unfold Checks.Recurrence.SourceTwice.read
      rw [read_step, fire "twice" twice.asFormula rfl (by decide)]
      change numericReading graph.rule
        (((read total after "source").map (· * 2)).map Value.number) = _
      rw [now]
      rfl
    rw [nextRequestIff, result]

def load : State Nat := initial (Object.empty.write "source" (some (.number 2)))
def base := run graph load 2
def single := setValue base "source" (.number 3)
def together := mergeObject base
  ((Object.empty.write "source" (some (.number 3))).write "twice" (some (.number 6)))

theorem twoRequests :
    values total base = (some 2, some 4, some 6) ∧
    request graph single "total" = some (some (.number 7)) ∧
    values total (step graph single) = (some 3, some 6, some 7) ∧
    request graph (step graph single) "total" = some (some (.number 9)) ∧
    values total (run graph single 2) = (some 3, some 6, some 9) :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem oneRequest :
    request graph together "twice" = some (some (.number 6)) ∧
    request graph together "total" = some (some (.number 9)) ∧
    request graph (step graph together) "total" = none ∧
    values total (step graph together) = (some 3, some 6, some 9) :=
  ⟨rfl, rfl, rfl, rfl⟩

theorem needsTwo : ∀ s ∈ [load, single],
    step graph s ≠ s ∧ step graph (step graph s) ≠ step graph s := by
  intro s h
  simp only [List.mem_cons, List.not_mem_nil, or_false] at h
  rcases h with rfl | rfl <;> exact ⟨notFixed total _ rfl, notFixed total _ rfl⟩

theorem needsOne : step graph together ≠ together ∧
    step graph (step graph together) = step graph together := by
  refine ⟨notFixed total _ rfl, ?_⟩
  apply (fixed_iff _ _).mpr
  apply Object.ext
  intro k
  change (watch graph _).read k = (watch graph together.fields).read k
  apply same_subscription
  intro expr atKey key mem
  rcases targets total k expr atKey with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩
  · simp [Unary.asFormula, twice] at mem
    subst key
    exact sourceStable together
  · simp [total] at mem
    rcases mem with rfl | rfl
    · exact sourceStable together
    · rw [read_step, oneRequest.1]
      rfl

theorem sameSettlement : step graph together = run graph single 2 := by
  apply fixed_ext graph _ _ needsOne.2 (settles single)
  apply Object.ext
  intro k
  by_cases ht : k = "total"
  · subst k
    exact Eq.trans (b := some (.number 9)) rfl rfl
  by_cases hw : k = "twice"
  · subst k
    exact Eq.trans (b := some (.number 6)) rfl rfl
  have unchanged (s : State Nat) : (step graph s).fields.read k = s.fields.read k := by
    rw [read_step]
    simp [request, graph, form, Object.read_write_at, ht, hw]
  change _ = (step graph (step graph single)).fields.read k
  rw [unchanged, unchanged, unchanged]
  by_cases hs : k = "source"
  · subst k
    exact Eq.trans (b := some (.number 3)) rfl rfl
  simp [together, mergeObject, Input.read_merge_object, single, setValue,
    Object.read_write_at, hw, hs] <;> rfl

#print axioms settles
#print axioms nextRequestIff
#print axioms changedSource
#print axioms twoRequests
#print axioms oneRequest
#print axioms needsTwo
#print axioms needsOne
#print axioms sameSettlement

def table : String := String.intercalate "\n" (
  header ++
  rows total "initial {source: 2}" load ++
  rows total "A. source.setValue(3)" single ++
  rows total "B. merge {source: 3, twice: 6}" together)

#eval IO.println table

end Checks.Scenes.DerivedJoin
