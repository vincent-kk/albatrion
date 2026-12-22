import Checks.Recurrence.AfterWrite.Single
import Checks.Scenes.AfterWrite.Observations

namespace Checks.Scenes.AfterWrite.PriceSource

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite Price
open StructureChain (rule gates pair)

def save : Inject.Handler Nat :=
  ⟨"price", fun v _ => Object.empty.write "saved" (some (v.map Value.number))⟩
abbrev hs := [save]
abbrev g := form hs
abbrev S := State g
abbrev wave (s : S) := Single.step s
def two (s : S) := wave (wave s)

variable (s : S)

def output :=
  if (pair s.flags).2 then
    (Inject.writes ⟨(current g s).derived, save⟩
      ⟨s.data.core, s.data.previous.head?⟩).read "saved"
  else none

theorem issue :
    output s = if (pair s.flags).2 && decide (s.data.previous.head? ≠ some (cell hs s "price"))
      then some ((cell hs s "price").map Value.number) else none := by
  unfold output
  cases (pair s.flags).2
  · rfl
  · rw [Inject.writes]
    change (if decide (s.data.previous.head? ≠ some (cell hs s "price")) then
      Object.empty.write "saved" (some ((cell hs s "price").map Value.number))
      else Object.empty).read "saved" = _
    split <;> simp_all

theorem saved :
    (wave s).data.core.fields.read "saved" =
      (output s).getD (s.data.core.fields.read "saved") := by
  have absent : Derived.request (current g s).derived s.data.core "saved" = none := rfl
  refine (Single.read_step s "saved").trans ?_
  rw [absent]
  unfold output
  change ((if (pair s.flags).2 then Inject.writes ⟨(current g s).derived, save⟩
    ⟨s.data.core, s.data.previous.head?⟩ else Object.empty).read "saved").getD _ = _
  cases (pair s.flags).2 <;> rfl

theorem outside (k : String) (ne : k ≠ "saved") :
    (wave s).data.core.fields.read k =
      (Derived.request (current g s).derived s.data.core k).getD (s.data.core.fields.read k) := by
  refine (Single.read_step s k).trans ?_
  simp only [Inject.writes]
  split
  · split <;> simp [save, Object.read_write_at, ne] <;> rfl
  · rfl

theorem keepOther (k : String) (ne : k ≠ "saved") (nc : k ≠ "copy") :
    (wave s).data.core.fields.read k = s.data.core.fields.read k := by
  rw [outside s k ne]
  simp [Derived.request, current, g, form, Object.read_write_at, nc]

variable {s} {on n : Nat} {m p : Bool}

theorem advance (h : Inputs (hs := hs) s on n m p) :
    Inputs (wave s) on n (decide (on = 1)) m := by
  have ho := (keepOther s "on" (by decide) (by decide)).trans h.switch
  have hm := (keepOther s "mode" (by decide) (by decide)).trans h.modeRaw
  refine ⟨ho, hm, (keepOther s "price" (by decide) (by decide)).trans h.priceRaw, ?_⟩
  exact (evaluated _ s.flags on ho hm).trans
    (congrArg (fun q => (decide (on = 1), q.1)) h.flags)

theorem previous (h : Inputs (hs := hs) s on n m p) :
    (wave s).data.previous = if p then [some n] else [] := by
  change (if (pair s.flags).2 then [cell hs s "price"] else []) = _
  rw [h.flags]
  cases p
  · rfl
  · exact congrArg (fun v => [v]) h.price

-- The copy and injection have both observed the settled price by now.
theorem settled (h : Inputs (hs := hs) s on n (decide (on = 1)) (decide (on = 1))) :
    wave (wave s) = wave s := by
  have next := advance h
  have eq := pair_ext (next.flags.trans h.flags.symm)
  apply (Single.fixed_iff (wave s)).mpr
  refine ⟨?_, ?_, ?_⟩
  · rw [eq]
    exact eq
  · change Derived.watch (current g (wave s)).derived (wave s).data.core.fields =
      Derived.watch (current g s).derived s.data.core.fields
    have same : current g (wave s) = current g s := by simp only [current, eq]
    rw [same]
    apply Object.ext
    intro k
    rw [Derived.read_watch, Derived.read_watch]
    by_cases hk : k = "copy"
    · subst k
      exact congrArg (fun v => some [v]) (show (current g s).derived.read
        (wave s).data.core.fields "price" = cell hs s "price" from by
          simp only [cell, Derived.Schema.read, keepOther s "price" (by decide) (by decide)])
    · simp [current, g, form, Object.read_write_at, hk]
  · exact (previous h).trans (previous next).symm

theorem bound (h : Inputs (hs := hs) s on n (decide (on = 1)) p) :
    wave (two s) = two s := settled (advance h)

theorem sameFixed {t : S} (a : wave s = s) (b : wave t = t)
    (flags : s.flags = t.flags) (fields : s.data.core.fields = t.data.core.fields) : s = t :=
  Single.sameFixed a b flags fields

#print axioms issue
#print axioms saved
#print axioms advance
#print axioms previous
#print axioms bound
#print axioms sameFixed

end Checks.Scenes.AfterWrite.PriceSource
