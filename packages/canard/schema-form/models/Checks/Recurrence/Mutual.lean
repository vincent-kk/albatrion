import Lean.Data.Json
import Checks.Recurrence.Fragments.Derived.Laws
import Checks.Schema.Field

namespace Checks.Recurrence.Mutual

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived

-- Both edges use the same increment. Zero is the identity on numbers.
private def link (k : Nat) (src : String) : Unary Nat (Option Nat) :=
  ⟨src, fun x => x.map (· + k)⟩

def graph (k : Nat) : Schema Nat where
  rule := Checks.Schema.Field.numeric
  formulas := (Object.empty.write "x" (some (link k "y").asFormula)).write
    "y" (some (link k "x").asFormula)

def schema (k : Nat) : Lean.Json :=
  let field := fun src =>
    let expr := "../" ++ (link k src).source ++ (if k = 0 then "" else " + " ++ toString k)
    Lean.Json.mkObj [("type", .str "number"), ("controls", Lean.Json.mkObj [("derived", .str expr)])]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("x", field "y"), ("y", field "x")])]

theorem cyclic (k : Nat) (rank : String → Nat) : ¬ Ranked (graph k) rank := by
  intro h
  have xy := (h "x" (link k "y").asFormula rfl).2 "y" (by simp [link, Unary.asFormula])
  have yx := (h "y" (link k "x").asFormula rfl).2 "x" (by simp [link, Unary.asFormula])
  exact Nat.lt_asymm xy yx

private def input (x y : Nat) : Object String (Input Nat) :=
  (Object.empty.write "x" (some (.number x))).write "y" (some (.number y))

def load (x y : Nat) := initial (input x y)

-- Names for existing derived states, with previous readings p of x and q of y.
def pair (k p q x y : Nat) : State Nat :=
  ⟨(load x y).fields, watch (graph k) (load p q).fields⟩

def edit (k p q x y : Nat) := overwriteObject (step (graph k) (load p q)) (input x y)

variable (k p q x y : Nat)

theorem initialized :
    step (graph k) (load p q) = pair k p q p q ∧ step (graph k) (load p q) ≠ load p q := by
  have empty : writes (graph k) (load p q) = Object.empty := by
    apply Object.ext
    intro j
    rw [writes, Object.read_ofRead, Object.read_empty]
    by_cases a : j = "x"
    · subst j; rfl
    by_cases b : j = "y"
    · subst j; rfl
    simp [request, graph, Object.read_write_at, a, b]
  refine ⟨by rw [step, empty, Object.overlay_empty]; rfl, ?_⟩
  intro eq
  have h := congrArg (fun s : State Nat => s.last.read "x") eq
  change some [some q] = (none : Option (List (Option Nat))) at h
  cases h

theorem fixedPair :
    step (graph k) (pair k p q x y) = pair k p q x y ↔ p = x ∧ q = y := by
  rw [fixed_iff]
  constructor
  · intro h
    have hx := congrArg (fun o => o.read "y") h
    have hy := congrArg (fun o => o.read "x") h
    change some [some x] = some [some p] at hx
    change some [some y] = some [some q] at hy
    simp at hx hy
    exact ⟨hx.symm, hy.symm⟩
  · rintro ⟨rfl, rfl⟩
    rfl

theorem ready :
    step (graph k) (step (graph k) (load p q)) = step (graph k) (load p q) := by
  rw [(initialized k p q).1, fixedPair]
  exact ⟨rfl, rfl⟩

theorem reached : edit k p q x y = pair k p q x y := rfl

/-- This identity follows from the two actual requests, including a skipped edge. -/
theorem pairStep :
    step (graph k) (pair k p q x y) =
      pair k x y (if q = y then x else y + k) (if p = x then y else x + k) := by
  unfold pair
  refine congrArg (fun f => State.mk f (watch (graph k) (load x y).fields)) ?_
  apply Object.ext
  intro j
  change (step (graph k) (pair k p q x y)).fields.read j = _
  rw [read_step]
  by_cases a : j = "x"
  · subst j
    change ((Wave.Recurrence.answer (link k "y").asFormula.eval (some [some q]) [some y]
      (some (.number x))).map (Option.map Value.number)).getD (some (.number x)) =
        some (.number (if q = y then x else y + k))
    by_cases h : q = y <;> simp [Wave.Recurrence.answer, h] <;> rfl
  by_cases b : j = "y"
  · subst j
    change ((Wave.Recurrence.answer (link k "x").asFormula.eval (some [some p]) [some x]
      (some (.number y))).map (Option.map Value.number)).getD (some (.number y)) =
        some (.number (if p = x then y else x + k))
    by_cases h : p = x <;> simp [Wave.Recurrence.answer, h] <;> rfl
  simp [request, graph, pair, load, initial, input, Input.read_overwrite_object, Object.read_write_at, a, b]

#print axioms cyclic
#print axioms initialized
#print axioms ready
#print axioms reached
#print axioms pairStep
#print axioms fixedPair

private def num (n : Option Nat) := (n.map toString).getD "undefined"

private def row (label : String) (n : Nat) (s : State Nat) :=
  let read := fun j => num ((graph k).read s.fields j)
  let last := fun j => ((s.last.read j).map fun args => num args.head?.join).getD "-"
  let write := fun j => ((request (graph k) s j).map fun v =>
    num (numericReading (graph k).rule v)).getD "-"
  "| " ++ String.intercalate " | " [label, toString n, read "x", read "y",
    last "y", last "x", write "x", write "y"] ++ " |"

def header :=
  ["| input | wave | x | y | last x | last y | write x | write y |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"]

def rows (label : String) (s : State Nat) (count : Nat) :=
  (List.range count).map fun n => row k (if n = 0 then label else "") n (run (graph k) s n)

end Checks.Recurrence.Mutual
