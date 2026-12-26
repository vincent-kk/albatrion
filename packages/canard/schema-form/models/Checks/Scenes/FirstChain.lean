import Lean.Data.Json
import Checks.Recurrence.Fragments.First.Laws
import Checks.Schema.Field

namespace Checks.Scenes.FirstChain

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Wave.Recurrence.Inject.Ordered (State)

private def factor : Nat := 2
private def offset : Nat := 1
private def double (key : String) : Unary Nat (Option Nat) := ⟨key, fun v => v.map (· * factor)⟩
private def plus : Unary Nat (Option Nat) := ⟨"twice", fun v => v.map (· + offset)⟩
private def graph : Inject.Ordered.Schema Nat where
  derived := {
    rule := Checks.Schema.Field.numeric
    formulas := ((Object.empty.write "twice" (some (double "source").asFormula)).write
      "total" (some plus.asFormula)).write "final" (some (double "total").asFormula) }
  handlers := []

private def schema : Lean.Json :=
  let numeric := ("type", Lean.Json.str "number")
  let field := fun expr => Lean.Json.mkObj
    [numeric, ("controls", Lean.Json.mkObj [("derived", .str expr)])]
  let twice := fun k => field ("../" ++ (double k).source ++ " * " ++ toString factor)
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("source", Lean.Json.mkObj [numeric]), ("twice", twice "source"),
    ("total", field ("../" ++ plus.source ++ " + " ++ toString offset)),
    ("final", twice "total")])]

#guard (Lean.Json.parse (include_str "FirstChain.json")).toOption == some schema

private def load : State Nat := Inject.Ordered.initial
  ((Object.empty.write "source" (some (.number 2))).write "total" (some (.number 99)))
private def chosen := First.select graph.derived (fun _ => true) load.core.fields
private def held := First.run graph chosen load
private def ordinary := First.run graph Object.empty load
private def edit : State Nat := {held 2 with core := Derived.setValue (held 2).core "source" (.number 3)}
private def later := First.run graph Object.empty edit
private def value (s : State Nat) := graph.derived.read s.core.fields

theorem allWaves (n : Nat) : value (held n) "total" = some 99 :=
  First.protected_read load graph (fun _ => true) load.core.fields "total" rfl rfl n

theorem requests :
    Derived.request graph.derived (held 1).core "total" = some (some (.number 5)) ∧
    value (held 2) "final" = some 198 ∧
    Derived.request graph.derived (held 2).core "final" = none ∧
    value (ordinary 2) "total" = some 5 ∧ value (ordinary 3) "final" = some 10 ∧
    value (later 3) "total" = some 7 ∧ value (later 3) "final" = some 14 :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

-- Only these three readings are observed, each by one formula.
private def inputs (s : State Nat) := (value s "source", value s "twice", value s "total")

private theorem settles (p : Fields Nat) (s : State Nat)
    (same : inputs (First.step graph p s) = inputs (First.view p s)) :
    First.step graph p (First.step graph p s) = First.step graph p s := by
  apply (First.settled_after_step_iff p s graph).mpr
  refine ⟨(Derived.watch_eq_iff _ _ _).mpr ?_, rfl⟩
  simp only [inputs, Prod.mk.injEq] at same
  intro k expr atKey key mem
  have refs : key = "source" ∨ key = "twice" ∨ key = "total" := by
    simp only [graph, Object.read_write_at, Object.read_empty] at atKey
    split at atKey <;> try split at atKey <;> try split at atKey
    all_goals simp at atKey
    all_goals subst expr; simp [Unary.asFormula, double, plus] at mem; simp [mem]
  rcases refs with rfl | rfl | rfl
  · exact same.1
  · exact same.2.1
  · exact same.2.2

theorem fixed :
    First.step graph chosen (held 2) = held 2 ∧
    First.step graph Object.empty (ordinary 3) = ordinary 3 ∧
    First.step graph Object.empty (later 3) = later 3 := by
  have next (p : Fields Nat) (s : State Nat) (n : Nat)
      (same : inputs (First.run graph p s (n + 1)) = inputs (First.view p (First.run graph p s n))) :
      First.step graph p (First.run graph p s (n + 1)) = First.run graph p s (n + 1) := by
    rw [First.run_succ] at same ⊢
    exact settles _ _ same
  exact ⟨next chosen load 1 (Eq.trans (b := (some 2, some 4, some 99)) rfl rfl),
    next Object.empty load 2 (Eq.trans (b := (some 2, some 4, some 5)) rfl rfl),
    next Object.empty edit 2 (Eq.trans (b := (some 3, some 6, some 7)) rfl rfl)⟩

theorem release : Inject.Ordered.step graph (held 2) = held 2 :=
  ((First.fixed_iff chosen (held 2) graph).mp fixed.1).2

#print axioms allWaves
#print axioms requests
#print axioms fixed
#print axioms release

-- An incoming change at each earlier wave rules out earlier settlement.
private theorem changes (s t : State Nat) (key : String) (x y : Option Nat)
    (left : value s key = x) (right : value t key = y) (diff : x ≠ y) : s ≠ t := by
  intro eq
  rw [eq, right] at left
  exact diff left.symm

theorem pending :
    held 0 ≠ held 1 ∧ held 1 ≠ held 2 ∧
    ordinary 0 ≠ ordinary 1 ∧ ordinary 1 ≠ ordinary 2 ∧ ordinary 2 ≠ ordinary 3 ∧
    later 0 ≠ later 1 ∧ later 1 ≠ later 2 ∧ later 2 ≠ later 3 := by
  have record (h : held 1 = held 2) : False := by
    have eq := congrArg (fun s : State Nat => s.core.last.read "total") h
    change some [none] = some [some (4 : Nat)] at eq
    cases eq
  exact ⟨changes (held 0) (held 1) "twice" none (some 4) rfl rfl (by decide), record,
    changes (ordinary 0) (ordinary 1) "twice" none (some 4) rfl rfl (by decide),
    changes (ordinary 1) (ordinary 2) "total" (some 99) (some 5) rfl rfl (by decide),
    changes (ordinary 2) (ordinary 3) "final" (some 198) (some 10) rfl rfl (by decide),
    changes (later 0) (later 1) "twice" (some 4) (some 6) rfl rfl (by decide),
    changes (later 1) (later 2) "total" (some 99) (some 7) rfl rfl (by decide),
    changes (later 2) (later 3) "final" (some 198) (some 14) rfl rfl (by decide)⟩

#print axioms pending

private def number (v : Option Nat) := (v.map toString).getD "undefined"

private def row (label : String) (n : Nat) (s : State Nat) :=
  let read := fun key => number (value s key)
  let write := fun key => match Derived.request graph.derived s.core key with
    | none => "-"
    | some raw => number (numericReading graph.derived.rule raw)
  let prior := ((s.core.last.read "total").map fun xs => number xs.head?.join).getD "off"
  "| " ++ String.intercalate " | " [label, toString n, read "source", read "twice",
    read "total", read "final", prior, write "twice", write "total", write "final"] ++ " |"

private def rows (label : String) (states : Nat → State Nat) (count : Nat) :=
  (List.range count).map fun n => row (if n = 0 then label else "") n (states n)

-- Reuse each reading instead of evaluating the entire prior history
-- again for each cell in the next row.
private def cache (s : State Nat) : State Nat :=
  let fields := ["source", "twice", "total", "final"].foldl
    (fun o k => o.write k (o.read k)) s.core.fields
  {s with core := {s.core with fields}}

private theorem cache_eq (s : State Nat) : cache s = s := by
  simp [cache]

private def trace (p : Fields Nat) (s : State Nat) : Nat → State Nat
  | 0 => cache (First.view p s)
  | n + 1 => cache (First.view p (Inject.Ordered.step graph (trace p s n)))

theorem trace_eq (p : Fields Nat) (s : State Nat) (n : Nat) :
    trace p s n = First.run graph p s n := by
  induction n with
  | zero => exact cache_eq _
  | succ n ih => rw [trace, cache_eq, ih, First.run]

#print axioms trace_eq

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | source | twice | total | final | last twice | write twice | write total | write final |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial, protected" (trace chosen load) 3 ++
  rows "source.setValue(3)" (trace Object.empty edit) 4 ++
  rows "initial, unprotected" (trace Object.empty load) 4))

end Checks.Scenes.FirstChain
