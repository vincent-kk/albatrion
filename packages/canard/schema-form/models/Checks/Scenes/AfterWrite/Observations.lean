import Checks.Scenes.AfterWrite.Price

namespace Checks.Scenes.AfterWrite.Price

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite
open StructureChain (rule gates pair)

variable {hs : List (Inject.Handler Nat)}

-- These equalities describe the relevant inputs and readings of actual
-- states. They do not prescribe any fields written by an expression.
structure Inputs (s : State (form hs)) (on n : Nat) (mode price : Bool) : Prop where
  switch : s.data.core.fields.read "on" = some (.number on)
  modeRaw : s.data.core.fields.read "mode" = some (.number 1)
  priceRaw : s.data.core.fields.read "price" = some (.number n)
  flags : pair s.flags = (mode, price)

theorem evaluated (f : Fields Nat) (x : Flags gates) (on : Nat)
    (ho : f.read "on" = some (.number on)) (hm : f.read "mode" = some (.number 1)) :
    pair (evaluate rule gates f x) = (decide (on = 1), (pair x).1) := by
  change (decide (numericReading rule (f.read "on") = some 1),
    decide (observedNumber rule (pair x).1 (f.read "mode") = some 1)) = _
  rw [ho, hm]
  change (decide (some on = some 1), _) = _
  simp only [Option.some.injEq]
  cases (pair x).1 <;> rfl

theorem loadedWith (hs : List (Inject.Handler Nat)) (x : Flags gates) (on n : Nat) :
    Inputs (loadWith hs x on n) on n (decide (on = 1)) (pair x).1 :=
  ⟨rfl, rfl, rfl, evaluated (loadWith hs x on n).data.core.fields x on rfl rfl⟩

theorem loaded (hs : List (Inject.Handler Nat)) (x : Flags gates) (n : Nat) :
    Inputs (load hs x n) 1 n true (pair x).1 :=
  loadedWith hs x 1 n

variable {s : State (form hs)} {on n : Nat} {m p : Bool}

theorem Inputs.edit (h : Inputs s on n m p) (k : Nat) :
    Inputs (setValue (form hs) s "on" (.number k)) k n (decide (k = 1)) m := by
  have mode : (setValue (form hs) s "on" (.number k)).data.core.fields.read "mode" =
      some (.number 1) := by
    simp only [setValue, finish, Derived.setValue, Object.read_write_of_ne _ _ _
      (show "mode" ≠ "on" by decide), h.modeRaw]
  refine ⟨rfl, mode, ?_, ?_⟩
  · simp only [setValue, finish, Derived.setValue, Object.read_write_of_ne _ _ _
      (show "price" ≠ "on" by decide), h.priceRaw]
  exact (evaluated (setValue (form hs) s "on" (.number k)).data.core.fields s.flags k rfl mode).trans
    (congrArg (fun q => (decide (k = 1), q.1)) h.flags)

theorem Inputs.price (h : Inputs s on n m p) :
    cell hs s "price" = if p then some n else none := by
  change observedNumber rule (pair s.flags).2 (s.data.core.fields.read "price") = _
  rw [h.flags, h.priceRaw]
  cases p <;> rfl

theorem Inputs.onValue (h : Inputs s on n m p) : cell hs s "on" = some on := by
  change numericReading rule (s.data.core.fields.read "on") = _
  rw [h.switch]
  rfl

theorem Inputs.last (h : Inputs s on n m p) :
    (step (form hs) s).data.core.last.read "copy" = some [if p then some n else none] :=
  congrArg (fun v => some [v]) h.price

theorem Inputs.next (h : Inputs s on n m p) (safe : PreservesSources hs) :
    Inputs (step (form hs) s) on n (decide (on = 1)) m := by
  have ho := (keep hs safe s "on" (by simp)).trans h.switch
  have hm := (keep hs safe s "mode" (by simp)).trans h.modeRaw
  refine ⟨ho, hm, (keep hs safe s "price" (by simp)).trans h.priceRaw, ?_⟩
  exact (evaluated _ s.flags on ho hm).trans
    (congrArg (fun q => (decide (on = 1), q.1)) h.flags)

theorem closing (safe : PreservesSources hs) (x : Flags gates) (n : Nat) :
    Inputs (close hs x n) 0 n false true :=
  ((((loaded hs x n).next safe).next safe).edit 0)

theorem opening (safe : PreservesSources hs) (x : Flags gates) (n : Nat) :
    Inputs (reopen hs x n) 1 n true false :=
  ((((closing safe x n).next safe).next safe).edit 1)

theorem unchanged (same : s.data.core.last.read "copy" = some [cell hs s "price"]) :
    request hs s = none :=
  Derived.skip_unchanged _ _ _ same.symm

theorem changed (v : Option Nat) (last : s.data.core.last.read "copy" = some [v])
    (diff : v ≠ cell hs s "price") :
    request hs s = some ((cell hs s "price").map Value.number) := by
  change (answer mirror.asFormula.eval _ [cell hs s "price"] _).map _ = _
  simp [answer, last, diff, mirror, Unary.asFormula]

-- Both scenes have the same subscription and no injection into copy.
def CopyAlone (handlers : List (Inject.Handler Nat)) : Prop :=
  ∀ (t : State (form handlers)) b, b ∈ Inject.Ordered.batches (current (form handlers) t) t.data →
    b.read "copy" = none

private theorem copyStep (alone : CopyAlone hs) (t : State (form hs)) :
    (step (form hs) t).data.core.fields.read "copy" =
      (request hs t).getD (t.data.core.fields.read "copy") :=
  Inject.Ordered.no_injection (current (form hs) t) t.data "copy" (alone t)

theorem copyWith (safe : PreservesSources hs) (alone : CopyAlone hs)
    (x : Flags gates) (k v : Nat) :
    (run (form hs) (loadWith hs x k v) 2).data.core.fields.read "copy" =
      if k = 1 then some (.number v) else none := by
  let t := loadWith hs x k v
  have h := loadedWith hs x k v
  have prev : (step (form hs) t).data.core.last.read "copy" = some [cell hs t "price"] := rfl
  have fresh : request hs t = some ((cell hs t "price").map Value.number) := rfl
  change (step (form hs) (step (form hs) t)).data.core.fields.read "copy" = _
  rw [copyStep alone, copyStep alone, fresh]
  by_cases eq : cell hs t "price" = cell hs (step (form hs) t) "price"
  · rw [eq] at prev
    rw [unchanged prev, eq, (h.next safe).price]
    by_cases hk : k = 1 <;> simp [hk]
  · rw [changed _ prev eq, (h.next safe).price]
    by_cases hk : k = 1 <;> simp [hk]

theorem copyAfterLoad (safe : PreservesSources hs) (alone : CopyAlone hs)
    (x : Flags gates) (v : Nat) :
    (run (form hs) (load hs x v) 2).data.core.fields.read "copy" = some (.number v) :=
  copyWith safe alone x 1 v

theorem copyAfterEdit (safe : PreservesSources hs) (alone : CopyAlone hs)
    (h : Inputs s on n m p) (flip : m ≠ p) :
    (run (form hs) s 2).data.core.fields.read "copy" =
      if m then some (.number n) else none := by
  have diff : (if p then some n else none) ≠ cell hs (step (form hs) s) "price" := by
    rw [(h.next safe).price]
    cases m <;> cases p <;> simp_all
  rw [run, run, run, copyStep alone, changed _ h.last diff, (h.next safe).price]
  cases m <;> rfl

#print axioms copyAfterLoad
#print axioms copyWith
#print axioms copyAfterEdit
#print axioms loaded
#print axioms Inputs.next
#print axioms Inputs.edit

end Checks.Scenes.AfterWrite.Price
