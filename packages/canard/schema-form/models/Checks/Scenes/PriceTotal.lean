import Lean.Data.Json
import Checks.Recurrence.Fragments.Derived.Laws
import Checks.Schema.Field

namespace Checks.Scenes.PriceTotal

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived

private def product : Formula Nat where
  sources := ["price", "quantity"]
  eval
    | [some p, some q] => some (p * q)
    | _ => none

def form : Schema Nat where
  rule := Checks.Schema.Field.numeric
  formulas := Object.empty.write "total" (some product)

private def schema : Lean.Json :=
  let numeric := ("type", Lean.Json.str "number")
  let refs := product.sources.map fun k => "../" ++ k
  let controls := Lean.Json.mkObj [("derived", .str (String.intercalate " * " refs))]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("price", Lean.Json.mkObj [numeric]), ("quantity", Lean.Json.mkObj [numeric]),
    ("total", Lean.Json.mkObj [numeric, ("controls", controls)])])]

#guard (Lean.Json.parse (include_str "PriceTotal.json")).toOption == some schema

private theorem target (k : String) (expr : Formula Nat)
    (h : form.formulas.read k = some expr) : k = "total" ∧ expr = product := by
  by_cases eq : k = "total"
  · subst k
    exact ⟨rfl, (Option.some.inj h).symm⟩
  simp [form, Object.read_write_at, eq] at h

theorem settles (s : State Nat) : step form (step form s) = step form s := by
  apply settled_by_rank form s (rank := fun k => if k = "total" then 1 else 0) _ 0
  all_goals
    intro k expr h
    obtain ⟨rfl, rfl⟩ := target k expr h
    simp [product]

private def pair (p q : Nat) : Object String (Input Nat) :=
  (Object.empty.write "price" (some (.number p))).write "quantity" (some (.number q))

def load := initial (pair 2 3)
def both := mergeObject (step form load) (pair 3 4)

-- Three continuations of the same settled object.
def swap := mergeObject (step form both) (pair 4 3)
def edit := setValue (step form both) "total" (.number 99)
def same := mergeObject edit (Object.empty.write "quantity" (some (.string "04")))
def editedSwap := mergeObject same (pair 4 3)
def replace := overwriteObject (step form both) (pair 3 5)

private def read (s : State Nat) (k : String) := numericReading form.rule (s.fields.read k)

theorem atomicPair :
    both.last.read "total" = some [some 2, some 3] ∧
    product.readings (form.read both.fields) = [some 3, some 4] ∧
    request form both "total" = some (some (.number 12)) ∧
    read (step form both) "total" = some 12 ∧
    request form (step form both) "total" = none :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- Compare two separate edits with settlement in between.
theorem separateEdits :
    let priceFirst := step form (setValue (step form load) "price" (.number 3))
    let quantityFirst := step form (setValue (step form load) "quantity" (.number 4))
    read priceFirst "total" = some 9 ∧ read quantityFirst "total" = some 8 ∧
    read (step form (setValue priceFirst "quantity" (.number 4))) "total" = some 12 ∧
    read (step form (setValue quantityFirst "price" (.number 3))) "total" = some 12 :=
  ⟨rfl, rfl, rfl, rfl⟩

-- A fixed point of the stored object alone need not be a fixed point of the state.
theorem equalProduct :
    request form swap "total" = some (some (.number 12)) ∧
    (step form swap).fields = swap.fields ∧ step form swap ≠ swap := by
  refine ⟨rfl, ?_, ?_⟩
  · apply Object.ext
    intro k
    rw [read_step]
    by_cases eq : k = "total"
    · subst k
      rfl
    · simp [request, form, Object.read_write_at, eq]
  · intro h
    have eq := congrArg (fun s => s.last.read "total") h
    exact (by decide : (some [some 4, some 3] : Option (List (Option Nat))) ≠
      some [some 3, some 4]) eq

theorem manualFixed : step form edit = edit := by
  apply edit_unwatched form _ (settles both)
  intro k expr h
  obtain ⟨rfl, rfl⟩ := target k expr h
  decide

theorem sameReading : step form same = same := by
  apply (fixed_after_edit form edit manualFixed same rfl).mpr
  intro k expr h key mem
  obtain ⟨rfl, rfl⟩ := target k expr h
  simp [product] at mem
  rcases mem with rfl | rfl <;> rfl

theorem editedTotal :
    same.fields.read "quantity" = some (.string "04") ∧
    read same "quantity" = some 4 ∧ request form same "total" = none ∧
    read same "total" = some 99 ∧ read editedSwap "total" = some 99 ∧
    request form editedSwap "total" = some (some (.number 12)) ∧
    read (step form editedSwap) "total" = some 12 :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem overwriteOneChange :
    replace.last.read "total" = some [some 3, some 4] ∧
    read replace "total" = none ∧ request form replace "total" = some (some (.number 15)) ∧
    read (step form replace) "total" = some 15 :=
  ⟨rfl, rfl, rfl, rfl⟩

private def aligned (s : State Nat) : Bool :=
  (watch form s.fields).read "total" == s.last.read "total"

private theorem notFixed (s : State Nat) (h : aligned s = false) : step form s ≠ s := by
  intro fixed
  simp [aligned, (fixed_iff form s).mp fixed] at h

theorem needsOne : ∀ s ∈ [load, both, swap, editedSwap, replace], step form s ≠ s := by
  intro s h
  simp only [List.mem_cons, List.not_mem_nil, or_false] at h
  rcases h with rfl | rfl | rfl | rfl | rfl <;> exact notFixed _ rfl

-- The same form and the same stored object can produce different next values.
-- Compare the last merge in B with a second manual edit after it settles.
theorem historyMatters :
    let s := editedSwap
    let t := setValue (step form s) "total" (.number 99)
    s.fields = t.fields ∧
    s.last.read "total" = some [some 3, some 4] ∧
    t.last.read "total" = some [some 4, some 3] ∧
    request form s "total" = some (some (.number 12)) ∧
    request form t "total" = none ∧
    read (step form s) "total" = some 12 ∧ read (step form t) "total" = some 99 ∧
    step form t = t ∧
    request form {s with last := Object.empty} "total" = none := by
  intro s t
  refine ⟨?_, rfl, rfl, rfl, rfl, rfl, rfl, ?_, rfl⟩
  · apply Object.ext
    intro k
    by_cases h : k = "total"
    · subst k
      exact Eq.trans (b := some (.number 99)) rfl rfl
    · simp [t, setValue, Object.read_write_at, h, read_step, request, form]
  · apply edit_unwatched form _ (settles s)
    intro k e he
    obtain ⟨rfl, rfl⟩ := target k e he
    decide

#print axioms historyMatters

#print axioms settles
#print axioms atomicPair
#print axioms separateEdits
#print axioms equalProduct
#print axioms manualFixed
#print axioms sameReading
#print axioms editedTotal
#print axioms overwriteOneChange
#print axioms needsOne

private def number (x : Option Nat) := (x.map toString).getD "undefined"

private def row (s : State Nat) (label : String) (wave : Nat) : String :=
  let cell := fun key => number (read s key)
  let last := match s.last.read "total" with
    | none => "-"
    | some xs => "(" ++ String.intercalate ", " (xs.map number) ++ ")"
  let write := match request form s "total" with
    | none => "-"
    | some none => "undefined"
    | some (some (.number x)) => toString x
    | some (some _) => "non-numeric"
  let fixed := if aligned s then "yes" else "no"
  "| " ++ String.intercalate " | " [label, toString wave, cell "price", cell "quantity",
    cell "total", last, write, fixed] ++ " |"

private def rows (label : String) (s : State Nat) : List String :=
  let first := row s label 0
  if aligned s then [first] else [first, row (step form s) "" 1]

def table : String := String.intercalate "\n" (
  ["| input | wave | price | quantity | total | last | write total | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {price: 2, quantity: 3}" load ++
  rows "merge {price: 3, quantity: 4}" both ++
  rows "A. merge {price: 4, quantity: 3}" swap ++
  rows "B. total.setValue(99)" edit ++
  rows "B. merge {quantity: \"04\"}" same ++
  rows "B. merge {price: 4, quantity: 3}" editedSwap ++
  rows "C. overwrite {price: 3, quantity: 5}" replace)

#eval IO.println table

#eval IO.println (String.intercalate "\n" (["| input | wave | price | quantity | total | last | write total | fixed |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "B. merge {price: 4, quantity: 3}" editedSwap ++
  rows "B. total.setValue(99) again" (setValue (step form editedSwap) "total" (.number 99))))

end Checks.Scenes.PriceTotal
