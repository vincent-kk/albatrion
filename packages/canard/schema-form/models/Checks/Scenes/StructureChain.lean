import Lean.Data.Json
import Checks.Recurrence.Activity.Laws
import Checks.Schema.Field

namespace Checks.Scenes.StructureChain

open Wave.Algebra Wave.Schema.Controls Checks.Schema.Activity Checks.Recurrence.Activity

def rule := Checks.Schema.Field.numeric
private def gate (key : String) : Unary Nat Bool := ⟨key, fun v => decide (v = some 1)⟩
def gates : Gates Nat :=
  (Object.empty.write "mode" (some (gate "on"))).write "price" (some (gate "mode"))

private def schema : Lean.Json :=
  let numeric := ("type", Lean.Json.str "number")
  let field := fun (e : Unary Nat Bool) => Lean.Json.mkObj
    [numeric, ("controls", Lean.Json.mkObj [("active", .str ("../" ++ e.source ++ " === 1"))])]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("on", Lean.Json.mkObj [numeric]), ("mode", field (gate "on")), ("price", field (gate "mode"))])]

#guard (Lean.Json.parse (include_str "StructureChain.json")).toOption == some schema

def pair (x : Flags gates) := (active gates x "mode", active gates x "price")

private def depth (k : String) : Nat :=
  if k = "price" then 2 else if k = "mode" then 1 else 0

private theorem ranked : Ranked gates depth := by
  intro k h
  by_cases p : k = "price"
  · subst k; exact (by decide : 1 < 2)
  by_cases m : k = "mode"
  · subst k; exact (by decide : 0 < 1)
  have atKey : gates.read k = some (gates.value k h) := by simp [Object.read, h]
  simp [gates, Object.read_write_at, p, m] at atKey

private theorem bound (k : String) (_ : gates.has k = true) : depth k ≤ 2 := by
  unfold depth
  split
  · exact Nat.le_refl 2
  split <;> decide

-- These are the simultaneous readings of the earlier acyclic example.
theorem afterTwo (f : Fields Nat) (x : Flags gates) :
    let m := (gate "on").eval (numericReading rule (f.read "on"))
    let p := (gate "mode").eval (observedNumber rule m (f.read "mode"))
    pair (run rule gates f x 2) = (m, p) ∧
    run rule gates f x 3 = run rule gates f x 2 :=
  ⟨rfl, fixed rule gates f ranked 2 bound x⟩

theorem agreeAfterTwo (f : Fields Nat) (x y : Flags gates) :
    run rule gates f x 2 = run rule gates f y 2 :=
  agree rule gates f ranked 2 bound x y

def load : Fields Nat := Value.fields (Input.object
  (((Object.empty.write "on" (some (.number 1))).write "mode" (some (.number 1))).write
    "price" (some (.number 7)))).overwrite

def edit (f : Fields Nat) (n : Nat) := f.write "on" (Input.number n).overwrite
def closed := edit load 0
def reopened := edit closed 1

-- Every input starts from the preceding settled flags. The arbitrary seed
-- for load is eliminated before the first external edit.
def ready (seed : Flags gates) := run rule gates load seed 2
def closing (seed : Flags gates) := run rule gates closed (ready seed)
def opening (seed : Flags gates) := run rule gates reopened (closing seed 2)

theorem changes (seed : Flags gates) :
    pair (closing seed 0) = (true, true) ∧
    pair (closing seed 1) = (false, true) ∧
    pair (closing seed 2) = (false, false) ∧
    pair (opening seed 1) = (true, false) ∧
    pair (opening seed 2) = (true, true) :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem restored (seed : Flags gates) :
    reopened = load ∧ opening seed 2 = ready seed := by
  have back : reopened = load := by
    unfold reopened closed edit
    rw [Object.write_write]
    exact Object.write_read load "on"
  refine ⟨back, ?_⟩
  unfold opening ready
  rw [back]
  exact agreeAfterTwo load _ _

#print axioms afterTwo
#print axioms agreeAfterTwo
#print axioms changes
#print axioms restored

private def row (label : String) (f : Fields Nat) (n : Nat) (x : Flags gates) :=
  let num := fun v : Option Nat => (v.map toString).getD "undefined"
  let stored := fun k => num (numericReading rule (f.read k))
  let cell := fun k => num (Checks.Schema.Activity.read rule gates f x k)
  let bit := fun k => if active gates x k then "1" else "0"
  "| " ++ String.intercalate " | " [label, toString n, stored "on", stored "mode",
    stored "price", bit "mode" ++ bit "price", cell "mode", cell "price"] ++ " |"

-- The first row is already settled. No initial flag convention is required.
#eval IO.println (
  let seed : Flags gates := fun _ _ => false
  String.intercalate "\n" (
    ["| input | evaluations | on | stored mode | stored price | active | mode | price |",
     "| --- | --- | --- | --- | --- | --- | --- | --- |",
     row "initial (settled)" load 2 (ready seed)] ++
    [0,1,2].map (fun n => row "on.setValue(0)" closed n (closing seed n)) ++
    [0,1,2].map (fun n => row "on.setValue(1)" reopened n (opening seed n))))

end Checks.Scenes.StructureChain
