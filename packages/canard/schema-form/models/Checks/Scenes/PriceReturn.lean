import Checks.Scenes.AfterWrite.PriceSource
import Checks.Scenes.SaveAfterWrite

namespace Checks.Scenes.PriceReturn

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite AfterWrite.Price AfterWrite.PriceSource
open StructureChain (rule pair)

#guard (include_str "PriceReturn.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    on: { type: 'number' },",
  "    mode: { type: 'number', controls: { active: '../on === 1' } },",
  "    " ++ save.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        active: '../mode === 1',",
  "        inject: value => ({ '../saved': value })",
  "      }",
  "    },",
  "    copy: { type: 'number', controls: { derived: '../" ++ mirror.source ++ "' } },",
  "    saved: { type: 'number' }",
  "  }",
  "}", ""]

variable (n v : Nat)

def start (k n : Nat) := initial g (priceInput k n)
def base := wave (start 1 n)
def hide := setValue g (base n) "on" (.number 0)
def hidden := two (hide n)
def edit := setValue g (hidden n) "saved" (.number v)
def showAgain := setValue g (edit n v) "on" (.number 1)

theorem loadedInputs (k : Nat) : Inputs (start k n) k n (decide (k = 1)) true :=
  loadedWith hs (seed true) k n

theorem baseInputs : Inputs (base n) 1 n true true :=
  advance (loadedInputs n 1)

theorem hideInputs : Inputs (hide n) 0 n false true := (baseInputs n).edit 0

theorem hiddenInputs : Inputs (hidden n) 0 n false false :=
  advance (advance (hideInputs n))

theorem editInputs : Inputs (edit n v) 0 n false false := by
  have h := hiddenInputs n
  have keep (k : String) (ne : k ≠ "saved") :
      (edit n v).data.core.fields.read k = (hidden n).data.core.fields.read k :=
    Object.read_write_of_ne _ _ _ ne
  have ho := (keep "on" (by decide)).trans h.switch
  have hm := (keep "mode" (by decide)).trans h.modeRaw
  refine ⟨ho, hm, (keep "price" (by decide)).trans h.priceRaw, ?_⟩
  exact (evaluated _ (hidden n).flags 0 ho hm).trans
    (congrArg (fun q => (false, q.1)) h.flags)

theorem showInputs : Inputs (showAgain n v) 1 n true false := (editInputs n v).edit 1

-- Only the destination was edited. Both observers retain their histories.
theorem editFixed : wave (edit n v) = edit n v := by
  have h := editInputs n v
  have before := (Single.fixed_iff (hidden n)).mp
    (bound (hideInputs n))
  apply (Single.fixed_iff (edit n v)).mpr
  refine ⟨pair_ext ?_, ?_, ?_⟩
  · rw [evaluated _ _ 0 h.switch h.modeRaw, h.flags]
    rfl
  · change Derived.watch (current g (edit n v)).derived (edit n v).data.core.fields =
      (hidden n).data.core.last
    rw [← before.2.1]
    apply Object.ext
    intro k
    rw [Derived.read_watch, Derived.read_watch]
    by_cases hk : k = "copy"
    · subst k
      exact congrArg (fun r => some [r]) (h.price.trans (hiddenInputs n).price.symm)
    · simp [current, g, form, Object.read_write_at, hk]
  · exact before.2.2.trans ((previous (hiddenInputs n)).trans (previous h).symm)

theorem fixed :
    wave (base n) = base n ∧ wave (hidden n) = hidden n ∧ wave (edit n v) = edit n v ∧
    wave (two (showAgain n v)) = two (showAgain n v) :=
  ⟨settled (loadedInputs n 1), bound (hideInputs n), editFixed n v, bound (showInputs n v)⟩

theorem initialValues :
    (base n).data.core.fields.read "saved" = some (.number n) ∧
    (base n).data.core.fields.read "copy" = some (.number n) := by
  have fresh : output (start 1 n) = some (some (.number n)) := rfl
  unfold base
  rw [saved, fresh, outside _ "copy" (by decide)]
  exact ⟨rfl, rfl⟩

theorem disappears :
    output (hide n) = none ∧ output (wave (hide n)) = none ∧
    (hidden n).data.previous = [] ∧
    (hidden n).data.core.fields.read "saved" = some (.number n) ∧
    (hidden n).data.core.fields.read "copy" = none := by
  have h := hideInputs n
  have after := advance h
  have same : (hide n).data.previous = [some n] := previous (loadedInputs n 1)
  have quiet : output (hide n) = none := by rw [issue, same, h.flags, h.price]; simp
  have off : output (wave (hide n)) = none := by rw [issue, after.flags]; rfl
  refine ⟨quiet, off, previous after, ?_, ?_⟩
  · unfold hidden two
    rw [saved, off, Option.getD_none, saved, quiet, Option.getD_none]
    exact (Object.read_write_of_ne _ _ _ (show "saved" ≠ "on" by decide)).trans (initialValues n).1
  · have change := changed (s := wave (hide n)) (some n) h.last (by rw [after.price]; simp)
    unfold hidden two
    rw [outside _ "copy" (by decide)]
    change (request hs (wave (hide n))).getD _ = _
    rw [change, after.price]
    rfl

theorem returns :
    let s := showAgain n v
    output s = none ∧ (wave s).data.core.fields.read "saved" = some (.number v) ∧
    output (wave s) = some (some (.number n)) ∧
    (two s).data.core.fields.read "saved" = some (.number n) ∧
    (two s).data.core.fields.read "copy" = some (.number n) := by
  intro s
  have h := showInputs n v
  have after := advance h
  have off : output s = none := by rw [issue, h.flags]; rfl
  have back : output (wave s) = some (some (.number n)) := by
    rw [issue, after.flags, previous h, after.price]
    rfl
  refine ⟨off, ?_, back, ?_, ?_⟩
  · rw [saved, off]
    rfl
  · rw [two, saved, back]
    rfl
  · have change := changed (s := wave s) none h.last (by rw [after.price]; simp)
    rw [two, outside _ "copy" (by decide)]
    change (request hs (wave s)).getD _ = _
    rw [change, after.price]
    rfl

-- A fresh load with on = 0 still starts with price visible for one wave.
theorem initiallyOff :
    let s := start 0 n
    wave (two s) = two s ∧
    output s = some (some (.number n)) ∧ output (wave s) = none ∧
    cell hs (two s) "price" = none ∧
    (two s).data.core.fields.read "saved" = some (.number n) := by
  intro s
  have h := loadedInputs n 0
  have off : output (wave s) = none := by rw [issue, (advance h).flags]; rfl
  refine ⟨bound h, rfl, off, (advance (advance h)).price, ?_⟩
  rw [two, saved, off, Option.getD_none, saved]
  rfl

theorem roundTrip : two (showAgain n v) = base n := by
  have back := advance (advance (showInputs n v))
  have init := baseInputs n
  have same := fixed n v
  apply sameFixed same.2.2.2 same.1 (pair_ext (back.flags.trans init.flags.symm))
  apply Object.ext
  intro k
  by_cases ho : k = "on"
  · subst k; exact back.switch.trans init.switch.symm
  by_cases hsav : k = "saved"
  · subst k; exact (returns n v).2.2.2.1.trans (initialValues n).1.symm
  by_cases hc : k = "copy"
  · subst k; exact (returns n v).2.2.2.2.trans (initialValues n).2.symm
  have untouched (s : S) (key : String) (w : Nat) (ne : k ≠ key) :
      (setValue g s key (.number w)).data.core.fields.read k = s.data.core.fields.read k :=
    Object.read_write_of_ne _ _ _ ne
  simp only [two, showAgain, edit, hidden, hide, keepOther _ k hsav hc,
    untouched _ _ _ ho, untouched _ _ _ hsav]

theorem direct : two (setValue g (hidden n) "on" (.number 1)) = base n := by
  have unchanged : edit n n = hidden n := by
    apply sameFixed (editFixed n n) (bound (hideInputs n))
      (pair_ext ((editInputs n n).flags.trans (hiddenInputs n).flags.symm))
    have reread := Object.write_read (hidden n).data.core.fields "saved"
    rw [(disappears n).2.2.2.1] at reread
    exact reread
  have back := roundTrip n n
  rw [showAgain, unchanged] at back
  exact back

#print axioms fixed
#print axioms initialValues
#print axioms disappears
#print axioms returns
#print axioms initiallyOff
#print axioms roundTrip
#print axioms direct

private def row (label : String) (i : Nat) (s : S) :=
  let number := AfterWrite.Price.number
  let bit := fun b : Bool => if b then "1" else "0"
  let flags := pair s.flags
  let read := fun k => number (cell hs s k)
  let write := fun v : Option (Option (Value Nat)) =>
    (v.map fun raw => number (numericReading rule raw)).getD "-"
  let last := (s.data.previous.head?.map number).getD "-"
  "| " ++ String.intercalate " | " [label, toString i, read "on", bit flags.1 ++ bit flags.2,
    number (numericReading rule (s.data.core.fields.read "price")), read "price",
    read "copy", read "saved", last, write (request hs s), write (output s)] ++ " |"

-- All rows end at a proved fixed point. B shares A's prefix through hide.
#eval IO.println (
  let header := ["input", "wave", "on", "active", "stored price", "price", "copy", "saved",
    "last inject", "write copy", "write saved"]
  let rows := fun label s => [row label 0 s, row "" 1 (wave s), row "" 2 (two s)]
  String.intercalate "\n" (
    ["| " ++ String.intercalate " | " header ++ " |",
     "| " ++ String.intercalate " | " (header.map fun _ => "---") ++ " |",
     row "initial (on = 1)" 0 (start 1 7), row "" 1 (base 7)] ++
    rows "on.setValue(0)" (hide 7) ++
    rows "A. on.setValue(1)" (setValue g (hidden 7) "on" (.number 1)) ++
    [row "B. saved.setValue(99)" 0 (edit 7 99)] ++
    rows "B. on.setValue(1)" (showAgain 7 99) ++
    rows "C. initial (on = 0)" (start 0 7)))

-- The same external inputs, with no manual edit, under both declarations.
private def compareRow (label : String) (onState : State SaveAfterWrite.g) (priceState : S) :=
  let showCells := fun handlers (s : State (form handlers)) =>
    ["price", "copy", "saved"].map (fun key => AfterWrite.Price.number (cell handlers s key))
  "| " ++ String.intercalate " | " ([label] ++
    showCells SaveAfterWrite.hs (run SaveAfterWrite.g onState 2) ++
    showCells hs (two priceState)) ++ " |"

#eval IO.println (
  let original := SaveAfterWrite.hs
  String.intercalate "\n" [
    "| input | on.inject · price | copy | saved | price.inject · price | copy | saved |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    compareRow "initial (on = 1)" (load original (seed true) 7) (start 1 7),
    compareRow "on.setValue(0)" (close original (seed true) 7) (hide 7),
    compareRow "on.setValue(1)" (reopen original (seed true) 7)
      (setValue g (hidden 7) "on" (.number 1)),
    compareRow "initial (on = 0)" (loadWith original (seed true) 0 7) (start 0 7)])

end Checks.Scenes.PriceReturn
