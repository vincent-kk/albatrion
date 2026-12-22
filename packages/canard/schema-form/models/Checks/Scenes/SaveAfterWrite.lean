import Checks.Scenes.AfterWrite.Observations
import Checks.Scenes.AfterWrite.Table

namespace Checks.Scenes.SaveAfterWrite

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Schema.Activity Checks.Recurrence.AfterWrite AfterWrite.Price
open StructureChain (gates rule pair)

private def save : Inject.Handler Nat :=
  ⟨"on", fun _ root => Object.empty.write "saved" (some ((root "price").map Value.number))⟩
abbrev hs := [save]
abbrev g := form hs

#guard (include_str "SaveAfterWrite.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ save.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        inject: (value, ctx) => ({ '../saved': ctx.rootValue.price })",
  "      }",
  "    },",
  "    mode: { type: 'number', controls: { active: '../on === 1' } },",
  "    price: { type: 'number', controls: { active: '../mode === 1' } },",
  "    copy: { type: 'number', controls: { derived: '../" ++ mirror.source ++ "' } },",
  "    saved: { type: 'number' }",
  "  }",
  "}", ""]

def batch (s : State g) :=
  Inject.writes ⟨(current g s).derived, save⟩ ⟨s.data.core, s.data.previous.head?⟩

private theorem omitted (s : State g) (b : Inject.Ordered.Batch Nat)
    (mem : b ∈ Inject.Ordered.batches (current g s) s.data) (k : String) (ne : k ≠ "saved") :
    b.read k = none := by
  change b ∈ [batch s] at mem
  rw [List.mem_singleton] at mem
  subst b
  unfold batch Inject.writes
  split <;> simp [save, Object.read_write_at, ne]

theorem safe : PreservesSources hs := by
  intro s b mem k hk
  apply omitted s b mem k
  simp at hk
  rcases hk with rfl | rfl | rfl <;> decide

theorem alone : CopyAlone hs :=
  fun s b mem => omitted s b mem "copy" (by decide)

theorem bound (x : Flags gates) (d : Inject.Ordered.State Nat) :
    let s := finish g x d
    step g (run g s 2) = run g s 2 :=
  twoWaves hs safe (by simp [hs, save]) x d

-- This is the actual ordered batch. Naming saved with a missing reading
-- clears it, whereas skipping the handler leaves it untouched.
private theorem savedStep (s : State g) :
    (step g s).data.core.fields.read "saved" =
      if s.data.previous.head? = some (cell hs s "on") then s.data.core.fields.read "saved"
      else (cell hs s "price").map Value.number := by
  have absent : Derived.request (current g s).derived s.data.core "saved" = none := rfl
  change ((Derived.step (current g s).derived s.data.core).fields.overlay
    (batch s)).read "saved" = _
  rw [Object.read_overlay, Derived.read_step, absent]
  change ((if decide (s.data.previous.head? ≠ some (cell hs s "on")) then
    Object.empty.write "saved" (some ((cell hs s "price").map Value.number))
    else Object.empty).read "saved").getD _ = _
  by_cases same : s.data.previous.head? = some (cell hs s "on") <;> simp [same]

private theorem previous {s : State g} {on n : Nat} {m p : Bool} (h : Inputs s on n m p) :
    (step g s).data.previous.head? = some (some on) := congrArg some h.onValue

theorem savedAtFirstRead {s : State g} {on n : Nat} {m p : Bool} (h : Inputs s on n m p)
    (trigger : s.data.previous.head? ≠ some (some on)) :
    (run g s 2).data.core.fields.read "saved" = if p then some (.number n) else none := by
  rw [run, run, run, savedStep, previous h, (h.next safe).onValue, ite_eq_left rfl,
    savedStep, h.onValue, ite_eq_right trigger, h.price]
  cases p <;> rfl

variable (x : Flags gates) (n : Nat)

theorem initialResult :
    let t := run g (load hs x n) 2
    pair t.flags = (true, true) ∧
    t.data.core.fields.read "copy" = some (.number n) ∧
    t.data.core.fields.read "saved" = (if (pair x).1 then some (.number n) else none) :=
  ⟨(((loaded hs x n).next safe).next safe).flags, copyAfterLoad safe alone x n,
    savedAtFirstRead (loaded hs x n) (by intro h; cases h)⟩

theorem closedResult :
    let t := run g (close hs x n) 2
    pair t.flags = (false, false) ∧
    t.data.core.fields.read "copy" = none ∧ t.data.core.fields.read "saved" = some (.number n) := by
  have h := closing safe x n
  have prev : (close hs x n).data.previous.head? = some (some 1) :=
    previous ((loaded hs x n).next safe)
  exact ⟨((h.next safe).next safe).flags, copyAfterEdit (m := false) safe alone h (by decide),
    savedAtFirstRead (p := true) h (by rw [prev]; decide)⟩

theorem reopenedResult :
    let t := run g (reopen hs x n) 2
    pair t.flags = (true, true) ∧
    t.data.core.fields.read "copy" = some (.number n) ∧ t.data.core.fields.read "saved" = none := by
  have h := opening safe x n
  have prev : (reopen hs x n).data.previous.head? = some (some 0) :=
    previous ((closing safe x n).next safe)
  exact ⟨((h.next safe).next safe).flags, copyAfterEdit (m := true) safe alone h (by decide),
    savedAtFirstRead (p := false) h (by rw [prev]; decide)⟩

-- The effect survives settlement. Equal mode seeds already agree at
-- state zero, while different ones leave distinct saved originals.
theorem sameSettledState (y : Flags gates) :
    run g (load hs x n) 2 = run g (load hs y n) 2 ↔ (pair x).1 = (pair y).1 := by
  constructor
  · intro eq
    have saved := congrArg (fun t : State g => t.data.core.fields.read "saved") eq
    rw [(initialResult x n).2.2, (initialResult y n).2.2] at saved
    cases hx : (pair x).1 <;> cases hy : (pair y).1 <;> simp_all
  · intro eq
    change active gates x "mode" = active gates y "mode" at eq
    rw [load_eq hs x, load_eq hs y, eq]

theorem noRoundTrip (visible : (pair x).1 = true) :
    run g (reopen hs x n) 2 ≠ run g (load hs x n) 2 := by
  intro eq
  have saved := congrArg (fun t : State g => t.data.core.fields.read "saved") eq
  rw [(reopenedResult x n).2.2, (initialResult x n).2.2, visible, ite_eq_left rfl] at saved
  contradiction

#print axioms bound
#print axioms savedAtFirstRead
#print axioms initialResult
#print axioms closedResult
#print axioms reopenedResult
#print axioms sameSettledState
#print axioms noRoundTrip

private def extra (s : State g) :=
  let prev := (s.data.previous.head?.map AfterWrite.Price.number).getD "off"
  let issued := (((batch s).read "saved").map fun v => number (numericReading rule v)).getD "-"
  [number (cell hs s "saved"), prev, issued]

#eval IO.println (table hs ["saved", "last on", "write saved"] extra)

end Checks.Scenes.SaveAfterWrite
