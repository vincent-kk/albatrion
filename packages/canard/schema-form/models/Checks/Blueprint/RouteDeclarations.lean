import Checks.Blueprint.WriteRoute
import Wave.Algebra.Array.Methods.Basic

namespace Checks.Blueprint.RouteDeclarations

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Tree
open Checks.Blueprint.WriteRoute

open Wave.StepWave.Form.Route

-- A single parent permits objects and arrays. Its "0" property is an
-- object and its items are arrays. Both inner values are absent.
inductive Site where | parent | obj | arr | leaf
  deriving DecidableEq

def graph : Form.Schema Nat Site where
  roots := [.parent]
  properties
    | .parent => [("0",.obj)]
    | .obj => [("0",.leaf)]
    | _ => []
  items d _ := match d with
    | .parent => [.arr]
    | .arr => [.leaf]
    | _ => []
  expand _ _ d := [d]

def types (d : Site) (k : Value.Kind) : Bool :=
  match d with
  | .parent => decide (k = .object ∨ k = .array)
  | .obj => decide (k = .object)
  | .arr => decide (k = .array)
  | .leaf => decide (k = .number)

def object : Raw Nat := some (.object Object.empty)
def array : Raw Nat := some (.array (Wave.Algebra.Array.ofItems [none]))

-- Numeric names retain their spelling in objects. An array name must
-- denote its index canonically. An absent union takes the object route.
theorem names :
    coordinate types [.parent] object "00" = some (.key "00") ∧
    coordinate types [.parent] array "00" = none ∧
    coordinate types [.parent] array "x" = none ∧
    coordinate types [.parent] array "12" = some (.index 12) ∧
    coordinate types [.parent] (none : Raw Nat) "0" = some (.key "0") ∧
    coordinate types [.arr] (none : Raw Nat) "0" = some (.index 0) :=
  ⟨rfl,rfl,rfl,rfl,rfl,rfl⟩

#print axioms names

theorem nested :
    bindPath graph types graph.roots object ["0","0"] = some [.key "0",.key "0"] ∧
    bindPath graph types graph.roots array ["0","0"] = some [.index 0,.index 0] :=
  ⟨rfl,rfl⟩

-- The same second token would see none in both cases.
theorem noFixedTail (t : Token) :
    ¬ (route object [.numeric 0,t] = [.key "0",.key "0"] ∧
       route array [.numeric 0,t] = [.index 0,.index 0]) := by
  rintro ⟨left,right⟩
  have h : select (N := Nat) none t = .key "0" := (List.cons.inj (List.cons.inj left).2).1
  have k : select (N := Nat) none t = .index 0 := (List.cons.inj (List.cons.inj right).2).1
  rw [h] at k
  contradiction

-- This is a local authorized write at p, before protection or structure.
def localWrite (v : Raw Nat) :=
  (bindPath graph types graph.roots v ["0","0"]).bind fun p =>
    write v p (some (.number 2))

def observations :=
  let obj := localWrite object
  let arr := localWrite array
  ((Integrated.numeric Nat).take (read? obj [.key "0",.key "0"]).join,
    (positions arr).length,
    match (read? arr [.index 0]).join with
    | some (.array xs) => some xs.length
    | _ => none)

theorem effects : observations = (some 2,1,some 0) := by decide +kernel

#eval observations
#print axioms effects
#print axioms selected
#print axioms sound
#print axioms nested
#print axioms noFixedTail

end Checks.Blueprint.RouteDeclarations
