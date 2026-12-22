import Checks.Recurrence.AfterWrite.Entry
import Checks.Scenes.AfterWrite.PriceSource

namespace Checks.Scenes.AfterWrite.DefaultPrice

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite
open PriceSource (save)
open StructureChain (rule)

def detail : Unary Nat Bool := ⟨"price", fun v => decide (v = some 7)⟩
def gates := StructureChain.gates.write "detail" (some detail)
abbrev g : Schema Nat := {PriceSource.g with gates}
abbrev S := State g
def fallback : Nat := 7

def start (input : Object String (Input Nat)) : S :=
  Entry.complete "price" (.number fallback) none (initial g input)

def edit (s : S) (k : String) (v : Input Nat) :=
  Entry.complete "price" (.number fallback) (some s) (setValue g s k v)

def wave (s : S) :=
  Entry.complete "price" (.number fallback) (some s) (Single.step s)

variable (s : S)

def bits := (active gates s.flags "mode", active gates s.flags "price",
  active gates s.flags "detail")

def read := (current g s).derived.read s.data.core.fields
def copyRequest := Derived.request (current g s).derived s.data.core "copy"
def savedRequest :=
  if (bits s).2.1 then
    (Inject.writes ⟨(current g s).derived, save⟩
      ⟨s.data.core, s.data.previous.head?⟩).read "saved"
  else none

private theorem flags_ext {s t : S} (same : bits s = bits t) : s.flags = t.flags := by
  funext k h
  change gates.has k = true at h
  have known : k = "mode" ∨ k = "price" ∨ k = "detail" := by
    have atKey : gates.read k = some (gates.value k h) := by simp [Object.read, h]
    by_cases m : k = "mode"
    · exact .inl m
    by_cases p : k = "price"
    · exact .inr (.inl p)
    by_cases d : k = "detail"
    · exact .inr (.inr d)
    simp [gates, StructureChain.gates, Object.read_write_at, m, p, d] at atKey
  rcases known with rfl | rfl | rfl
  · exact congrArg Prod.fst same
  · exact congrArg (fun t => t.2.1) same
  · exact congrArg (fun t => t.2.2) same

-- The only targets are copy and saved. The observation gate is read-only.
private theorem untargeted (k : String) (ns : k ≠ "saved") (nc : k ≠ "copy") :
    (Single.step s).data.core.fields.read k = s.data.core.fields.read k := by
  have no : Derived.request (current g s).derived s.data.core k = none := by
    simp [Derived.request, current, g, PriceSource.g, Price.form,
      Object.read_write_at, nc]
  refine (Single.read_step s k).trans ?_
  rw [no]
  simp only [Inject.writes]
  split
  · split <;> simp [save, Object.read_write_at, ns]
  · rfl

theorem untouched :
    (Single.step s).data.core.fields.read "price" = s.data.core.fields.read "price" :=
  untargeted s _ (by decide) (by decide)

theorem outside (k : String) (np : k ≠ "price") (ns : k ≠ "saved") (nc : k ≠ "copy") :
    (wave s).data.core.fields.read k = s.data.core.fields.read k :=
  (Object.read_write_of_ne _ _ _ np).trans (untargeted s k ns nc)

theorem outsideEdit (k key : String) (v : Input Nat) (np : k ≠ "price") (ne : k ≠ key) :
    (edit s key v).data.core.fields.read k = s.data.core.fields.read k :=
  (Object.read_write_of_ne _ _ _ np).trans (Object.read_write_of_ne _ _ _ ne)

theorem sameFixed {a b : S} (fa : wave a = a) (fb : wave b = b)
    (flags : bits a = bits b) (fields : a.data.core.fields = b.data.core.fields) : a = b :=
  Single.sameFixed ((Entry.fixed_iff _ _ a _ (untouched a)).mp fa)
    ((Entry.fixed_iff _ _ b _ (untouched b)).mp fb) (flags_ext flags) fields

-- After one wave both histories are known. Check exactly the observations
-- that can affect another wave, plus stability of all three gates.
theorem quiet
    (stable : bits (finish g (wave s).flags (wave s).data) = bits (wave s))
    (enabled : (bits (wave s)).2.1 = (bits s).2.1)
    (same : read (wave s) "price" = read s "price") :
    wave (wave s) = wave s := by
  apply (Entry.fixed_iff "price" (.number fallback) (wave s) _ (untouched (wave s))).mpr
  apply (Single.fixed_iff (wave s)).mpr
  refine ⟨flags_ext stable, ?_, ?_⟩
  · change Derived.watch (current g (wave s)).derived (wave s).data.core.fields =
      Derived.watch (current g s).derived s.data.core.fields
    apply Object.ext
    intro k
    rw [Derived.read_watch, Derived.read_watch]
    by_cases hk : k = "copy"
    · subst k; exact congrArg (fun v => some [v]) same
    · simp [current, g, PriceSource.g, Price.form, Object.read_write_at, hk]
  · change (if (bits s).2.1 then [read s "price"] else []) =
      (if (bits (wave s)).2.1 then [read (wave s) "price"] else [])
    rw [enabled]
    cases (bits s).2.1
    · rfl
    · exact congrArg (fun v => [v]) same.symm

#print axioms untouched
#print axioms sameFixed
#print axioms quiet

end Checks.Scenes.AfterWrite.DefaultPrice
