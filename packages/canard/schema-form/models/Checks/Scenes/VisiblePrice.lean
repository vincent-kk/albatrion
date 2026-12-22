import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.VisiblePrice

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject

private def gate : Unary Nat Bool := ⟨"on", fun v => decide (v = some 1)⟩
private def price := "price"
private def copy := "copy"
private def total := "total"
private def quantity := "quantity"
private def mirror : Unary Nat (Option Nat) := ⟨price, id⟩

-- Only the external input can change the gate. Both writers stay active.
-- Every quantity in this scene is numeric.
private def graph (on : Bool) : Schema Nat where
  derived := {
    rule := Checks.Schema.Field.numeric
    formulas := Object.empty.write copy (some mirror.asFormula)
    active := fun k => if k = price then on else true }
  handler := ⟨quantity, fun q root =>
    let product := (root price).bind fun p => q.map (· * p)
    Object.empty.write total (some (product.map Value.number))⟩

#guard (include_str "VisiblePrice.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ gate.source ++ ": { type: 'number' },",
  "    " ++ price ++ ": { type: 'number', controls: { active: '../on === 1' } },",
  "    " ++ (graph true).handler.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        inject: (value, ctx) => ({",
  "          '../" ++ total ++ "': ctx.rootValue." ++ price ++ " === undefined",
  "            ? undefined",
  "            : value * ctx.rootValue." ++ price,
  "        })",
  "      }",
  "    },",
  "    " ++ copy ++ ": { type: 'number', controls: { derived: '../" ++ mirror.source ++ "' } },",
  "    " ++ total ++ ": { type: 'number' }",
  "  }",
  "}", ""]

private def enabled (s : State Nat) :=
  gate.eval (numericReading Checks.Schema.Field.numeric (s.core.fields.read gate.source))

private def advance (s : State Nat) := step (graph (enabled s)) s

private def load := initial (((Object.empty.write "on" (some (.number 1))).write
  price (some (.number 7))).write quantity (some (.number 2)))

private def hide : State Nat :=
  let s := advance load
  let patch := (Object.empty.write "on" (some (.number 0))).write quantity (some (.number 3))
  {s with core := Derived.mergeObject s.core patch}

private def showPrice : State Nat :=
  let s := advance hide
  {s with core := Derived.setValue s.core "on" (.number 1)}

private def edit : State Nat :=
  let s := advance showPrice
  {s with core := Derived.setValue s.core quantity (.number 4)}

-- Holding the object and history fixed isolates the effect of using
-- the always-active reading instead of the selected one.
theorem ignoresActivity :
    rootValue (graph true) hide price = some 7 ∧
    (advance load).core.fields.read total = some (.number 14) ∧
    (step (graph true) hide).core.fields.read copy = some (.number 7) ∧
    (step (graph true) hide).core.fields.read total = some (.number 21) :=
  ⟨rfl, rfl, rfl, rfl⟩

theorem hidden :
    enabled hide = false ∧ fires (graph false) hide = true ∧
    rootValue (graph false) hide price = none ∧
    Derived.request (graph false).derived hide.core copy = some none ∧
    (writes (graph false) hide).read total = some none ∧
    (advance hide).core.fields.read price = some (.number 7) ∧
    (advance hide).core.fields.read copy = none ∧
    (advance hide).core.fields.read total = none :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem restored :
    enabled showPrice = true ∧ fires (graph true) showPrice = false ∧
    (advance showPrice).core.fields.read copy = some (.number 7) ∧
    (advance showPrice).core.fields.read total = none ∧
    (advance edit).core.fields.read total = some (.number 28) :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

private theorem settles (s : State Nat) (on : Bool) (before : enabled s = on)
    (after : enabled (advance s) = on)
    (q : reading (graph on) s = reading (graph on) (advance s))
    (p : rootValue (graph on) s price = rootValue (graph on) (advance s) price) :
    advance (advance s) = advance s := by
  change step (graph (enabled (advance s))) (advance s) = advance s
  rw [after]
  unfold advance at q p ⊢
  rw [before] at q p ⊢
  apply (settled_after_step_iff _ _).mpr
  refine ⟨q, ?_⟩
  intro k expr atKey key mem
  by_cases h : k = copy
  · subst k
    simp [graph] at atKey
    subst expr
    simp [Unary.asFormula, mirror] at mem
    exact mem ▸ p
  · simp [graph, Object.read_write_at, h] at atKey

theorem fixed :
    advance (advance load) = advance load ∧ advance (advance hide) = advance hide ∧
    advance (advance showPrice) = advance showPrice ∧ advance (advance edit) = advance edit :=
  ⟨settles load true rfl rfl (Eq.trans (b := some 2) rfl rfl) (Eq.trans (b := some 7) rfl rfl),
   settles hide false rfl rfl (Eq.trans (b := some 3) rfl rfl) (Eq.trans (b := none) rfl rfl),
   settles showPrice true rfl rfl (Eq.trans (b := some 3) rfl rfl) (Eq.trans (b := some 7) rfl rfl),
   settles edit true rfl rfl (Eq.trans (b := some 4) rfl rfl) (Eq.trans (b := some 7) rfl rfl)⟩

private theorem changes (s : State Nat) (key : String) (before after : Option Nat)
    (prev : numericReading Checks.Schema.Field.numeric (s.core.fields.read key) = before)
    (next : numericReading Checks.Schema.Field.numeric ((advance s).core.fields.read key) = after)
    (diff : before ≠ after) : advance s ≠ s := by
  intro eq
  rw [eq, prev] at next
  exact diff next

theorem pending :
    advance load ≠ load ∧ advance hide ≠ hide ∧
    advance showPrice ≠ showPrice ∧ advance edit ≠ edit :=
  ⟨changes load copy none (some 7) rfl rfl (by decide),
   changes hide copy (some 7) none rfl rfl (by decide),
   changes showPrice copy none (some 7) rfl rfl (by decide),
   changes edit total none (some 28) rfl rfl (by decide)⟩

#print axioms ignoresActivity
#print axioms hidden
#print axioms restored
#print axioms fixed
#print axioms pending

private def num (x : Option Nat) := (x.map toString).getD "undefined"
private def showWrite (x : Option (Option (Value Nat))) :=
  (x.map fun v => num (numericReading Checks.Schema.Field.numeric v)).getD "-"

private def row (label : String) (wave : Nat) (s : State Nat) :=
  let g := graph (enabled s)
  let cell := fun k => num (rootValue g s k)
  "| " ++ String.intercalate " | " [label, toString wave, cell "on", cell quantity,
    cell price, cell copy, cell total, showWrite (Derived.request g.derived s.core copy),
    showWrite ((writes g s).read total)] ++ " |"

private def rows (label : String) (s : State Nat) :=
  [row label 0 s, row "" 1 (advance s)]

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | on | quantity | price | copy | total | derived | inject |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {on: 1, price: 7, quantity: 2}" load ++
  rows "merge {on: 0, quantity: 3}" hide ++ rows "on.setValue(1)" showPrice ++
  rows "quantity.setValue(4)" edit))

end Checks.Scenes.VisiblePrice
