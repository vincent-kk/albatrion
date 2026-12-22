import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.RootPrice

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Inject
open Wave.Schema.Controls (Formula Unary)

private def price := "price"
private def quantity := "quantity"
private def target := "total"
private def factor : Nat := 2

-- All observed multiplications in the scene have two natural operands.
private def emit (value : Option Nat) (root : RootValue Nat) : Object String (Option (Value Nat)) :=
  match value, root price with
  | some q, some p => Object.empty.write target (some (some (.number (q * p))))
  | _, _ => Object.empty

private def rate : Unary Nat (Option Nat) := ⟨quantity, fun q => q.map (· * factor)⟩

-- Two fixed schemas. Only the second declares a derived price.
def graph (auto : Bool) : Schema Nat where
  derived := {
    rule := Checks.Schema.Field.numeric
    formulas := if auto then Object.empty.write price (some rate.asFormula) else Object.empty }
  handler := ⟨quantity, emit⟩

private def schemas := String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ price ++ ": { type: 'number' },",
  "    " ++ (graph false).handler.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        inject: (value, ctx) => ({",
  "          '../" ++ target ++ "': value * ctx.rootValue." ++ price,
  "        })",
  "      }",
  "    },",
  "    " ++ target ++ ": { type: 'number' }",
  "  }",
  "}", "",
  "const withDerivedPrice = {",
  "  ...schema,",
  "  properties: {",
  "    ...schema.properties,",
  "    " ++ price ++ ": { type: 'number', controls: { derived: '../" ++
    rate.source ++ " * " ++ toString factor ++ "' } }",
  "  }",
  "}", ""]

#guard (include_str "RootPrice.js") == schemas

private theorem onlyQuantity (auto : Bool) (k : String) (expr : Formula Nat)
    (defined : (graph auto).derived.formulas.read k = some expr)
    (key : String) (mem : key ∈ expr.sources) : key = quantity := by
  cases auto
  · simp [graph] at defined
  · by_cases eq : k = price
    · subst k
      simp [graph] at defined
      subst expr
      simpa [Unary.asFormula, rate] using mem
    · simp [graph, Object.read_write_at, eq] at defined

-- Neither schema can write quantity, the only trigger and the only
-- possible derived dependency. Even a new price cannot trigger a replay.
theorem oneWave (auto : Bool) (s : State Nat) :
    step (graph auto) (step (graph auto) s) = step (graph auto) s := by
  have qty : (step (graph auto) s).core.fields.read quantity = s.core.fields.read quantity := by
    have skip : (writes (graph auto) s).read quantity = none := by
      unfold writes
      split
      · change (emit _ _).read quantity = none
        unfold emit
        split <;> rfl
      · rfl
    have noFormula : (graph auto).derived.formulas.read quantity = none := by
      cases auto <;> rfl
    simp only [step, Object.read_overlay, skip, Option.getD_none, Derived.read_step]
    simp [Derived.request, noFormula]
  have stable : rootValue (graph auto) s quantity =
      rootValue (graph auto) (step (graph auto) s) quantity := by
    simp only [rootValue, Derived.Schema.read, qty]
  apply (settled_after_step_iff _ _).mpr
  refine ⟨stable, ?_⟩
  intro k expr h key mem
  rw [onlyQuantity auto k expr h key mem]
  exact stable

-- The product reflects the two readings at the start of the wave.
-- There is no premise about the price at the end of the wave.
theorem productAtCall (auto : Bool) (s : State Nat) (q p : Nat)
    (changed : s.previous ≠ some (some q)) (qty : reading (graph auto) s = some q)
    (unit : rootValue (graph auto) s price = some p) :
    (step (graph auto) s).core.fields.read target = some (.number (q * p)) := by
  apply read_injected
  rw [fire_changed _ _ (fun eq => changed (eq.trans (congrArg some qty))), qty]
  change (emit (some q) (rootValue (graph auto) s)).read target = _
  simp [emit, unit]

-- Entry is outside this scene. The observation begins with quantity 2.
def load : State Nat :=
  let input := ((Object.empty.write price (some (.number 4))).write quantity
    (some (.number 2))).write target (some (.number 8))
  ⟨Derived.initial input, some (some 2)⟩

def base (auto : Bool) := step (graph auto) load
def priceOnly : State Nat := {load with core := Derived.setValue load.core price (.number 6)}
def editQuantity (s : State Nat) : State Nat :=
  {s with core := Derived.setValue s.core quantity (.number 3)}
def both (auto : Bool) : State Nat :=
  let s := base auto
  let patch := (Object.empty.write price (some (.number 6))).write quantity (some (.number 3))
  {s with core := Derived.mergeObject s.core patch}

def later := editQuantity priceOnly
def simultaneous := editQuantity (base true)

private def values (auto : Bool) (s : State Nat) :=
  let read := rootValue (graph auto) s
  (read price, read quantity, read target)

theorem initialValues (auto : Bool) :
    values auto (base auto) = (some 4, some 2, some 8) := by
  cases auto <;> rfl

private theorem plainFixed (s : State Nat) (empty : s.core.last = Object.empty)
    (same : s.previous = some (reading (graph false) s)) : step (graph false) s = s := by
  apply (fixed_iff _ _).mpr
  refine ⟨(Derived.fixed_iff _ _).mpr ?_, same⟩
  rw [empty]
  apply Object.ext
  intro k
  rw [Derived.read_watch]
  rfl

theorem priceAlone :
    step (graph false) load = load ∧ step (graph false) priceOnly = priceOnly ∧
    fires (graph false) priceOnly = false ∧
    values false priceOnly = (some 6, some 2, some 8) :=
  ⟨plainFixed load rfl rfl, plainFixed priceOnly rfl rfl, rfl, rfl⟩

theorem latestPrice :
    fires (graph false) later = true ∧
    (writes (graph false) later).read target = some (some (.number 18)) ∧
    values false (step (graph false) later) = (some 6, some 3, some 18) :=
  ⟨rfl, rfl, rfl⟩

theorem parentMerge (auto : Bool) :
    rootValue (graph auto) (both auto) price = some 6 ∧
    (writes (graph auto) (both auto)).read target = some (some (.number 18)) ∧
    values auto (step (graph auto) (both auto)) = (some 6, some 3, some 18) := by
  cases auto <;> exact ⟨rfl, rfl, rfl⟩

theorem sameWave :
    rootValue (graph true) simultaneous price = some 4 ∧
    Derived.request (graph true).derived simultaneous.core price = some (some (.number 6)) ∧
    (writes (graph true) simultaneous).read target = some (some (.number 12)) ∧
    values true (step (graph true) simultaneous) = (some 6, some 3, some 12) ∧
    fires (graph true) (step (graph true) simultaneous) = false :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- A raw string can yield the same root argument as a numeric write.
theorem interpretedPrice :
    let raw := Derived.setValue load.core price (.string "06")
    let s := editQuantity ⟨raw, load.previous⟩
    s.core.fields.read price = some (.string "06") ∧
    rootValue (graph false) s price = some 6 ∧
    (writes (graph false) s).read target = some (some (.number 18)) :=
  ⟨rfl, rfl, rfl⟩

private theorem pending (auto : Bool) (s : State Nat) (h : fires (graph auto) s = true) :
    step (graph auto) s ≠ s := by
  intro fixed
  simp [fires, ((fixed_iff _ _).mp fixed).2] at h

-- Together with oneWave, these exclusions certify the first fixed rows.
theorem needsOne :
    step (graph true) load ≠ load ∧
    step (graph false) later ≠ later ∧
    step (graph true) simultaneous ≠ simultaneous ∧
    ∀ auto, step (graph auto) (both auto) ≠ both auto := by
  refine ⟨?_, pending _ _ rfl, pending _ _ rfl, ?_⟩
  · intro fixed
    have eq := congrArg (fun s => s.core.last.read price) fixed
    exact (by decide : (some [some 2] : Option (List (Option Nat))) ≠ none) eq
  · intro auto
    cases auto <;> exact pending _ _ rfl

#print axioms oneWave
#print axioms productAtCall
#print axioms initialValues
#print axioms priceAlone
#print axioms latestPrice
#print axioms parentMerge
#print axioms sameWave
#print axioms interpretedPrice
#print axioms needsOne

private def number (n : Option Nat) := (n.map toString).getD "undefined"

private def showWrite : Option (Option (Value Nat)) → String
  | none => "-"
  | some none => "undefined"
  | some (some (.number n)) => toString n
  | some (some _) => "non-numeric"

private def aligned (auto : Bool) (s : State Nat) : Bool :=
  let g := graph auto
  !fires g s && (Derived.watch g.derived s.core.fields).read price == s.core.last.read price

private def row (auto : Bool) (label : String) (s : State Nat) (wave : Nat) : String :=
  let g := graph auto
  let cell := fun key => number (rootValue g s key)
  let sampled := if fires g s then cell price else "-"
  let fixed := if aligned auto s then "yes" else "no"
  "| " ++ String.intercalate " | " [label, toString wave, cell price, cell quantity,
    cell target, (s.previous.map number).getD "-", sampled, showWrite (Derived.request g.derived s.core price),
    showWrite ((writes g s).read target), fixed] ++ " |"

private def rows (auto : Bool) (label : String) (s : State Nat) : List String :=
  let first := row auto label s 0
  if aligned auto s then [first] else [first, row auto "" (step (graph auto) s) 1]

def table := String.intercalate "\n" (
  ["| input | wave | price | quantity | total | last quantity | inject reads price | write price | write total | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows false "schema: initial" load ++
  rows false "A. price.setValue(6)" priceOnly ++
  rows false "A. quantity.setValue(3)" later ++
  rows false "B. merge {price: 6, quantity: 3}" (both false) ++
  rows true "withDerivedPrice: initial" load ++
  rows true "C. quantity.setValue(3)" simultaneous ++
  rows true "D. merge {price: 6, quantity: 3}" (both true))

#eval IO.println table

end Checks.Scenes.RootPrice
