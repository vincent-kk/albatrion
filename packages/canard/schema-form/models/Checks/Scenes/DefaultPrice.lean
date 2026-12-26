import Checks.Scenes.AfterWrite.DefaultPrice
import Checks.Scenes.AfterWrite.Table

namespace Checks.Scenes.DefaultPrice

open Wave.Algebra Wave.Schema.Controls Checks.Recurrence.AfterWrite
open AfterWrite.DefaultPrice
open Checks.Scenes.AfterWrite

#guard (include_str "DefaultPrice.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    on: { type: 'number' },",
  "    mode: { type: 'number', controls: { active: '../on === 1' } },",
  "    " ++ PriceSource.save.source ++ ": {",
  "      type: 'number',",
  "      default: " ++ toString fallback ++ ",",
  "      controls: {",
  "        active: '../mode === 1',",
  "        inject: value => ({ '../saved': value })",
  "      }",
  "    },",
  "    detail: { type: 'number', controls: { active: '../" ++ detail.source ++ " === 7' } },",
  "    copy: { type: 'number', controls: { derived: '../" ++ Price.mirror.source ++ "' } },",
  "    saved: { type: 'number' }",
  "  }",
  "}", ""]

def input (on mode : Nat) : Object String (Input Nat) :=
  (Object.empty.write "on" (some (.number on))).write "mode" (some (.number mode))

def supplied := start ((input 1 1).write "price" (some (.number 7)))
def missing := start (input 1 1)
def base := wave missing
def cleared := edit base "price" .undefined
def hide := edit (wave cleared) "on" (.number 0)
def showAgain := edit (wave (wave hide)) "on" (.number 1)
def transient := start (input 0 1)
def absent := start (input 0 0)

theorem first :
    bits supplied = (true, true, true) ∧ bits missing = (true, true, false) ∧
    read missing "price" = some 7 ∧ savedRequest missing = some (some (.number 7)) ∧
    copyRequest missing = some (some (.number 7)) ∧
    bits base = (true, true, true) ∧ read base "saved" = some 7 ∧
    read base "copy" = some 7 := by
  repeat' constructor

theorem clearing :
    bits cleared = (true, true, false) ∧ read cleared "price" = none ∧
    savedRequest cleared = some none ∧ copyRequest cleared = some none ∧
    (wave cleared).data.core.fields.read "price" = none ∧
    read (wave cleared) "saved" = none ∧ read (wave cleared) "copy" = none := by
  repeat' constructor

-- Both of these states read price as missing. The first still remembers
-- the last active reading, so the wave cannot stop yet.
theorem hiddenRecord :
    (wave hide).data.previous = [none] ∧ (wave (wave hide)).data.previous = [] ∧
    wave (wave hide) ≠ wave hide := by
  have before : (wave hide).data.previous = [none] := rfl
  have after : (wave (wave hide)).data.previous = [] := rfl
  refine ⟨before, after, ?_⟩
  intro eq
  rw [eq, before] at after
  cases after

theorem returnCall :
    bits showAgain = (true, false, false) ∧
    showAgain.data.core.fields.read "price" = none ∧
    savedRequest showAgain = none ∧
    bits (wave showAgain) = (true, true, false) ∧
    read (wave showAgain) "price" = some 7 ∧
    savedRequest (wave showAgain) = some (some (.number 7)) ∧
    copyRequest (wave showAgain) = some (some (.number 7)) ∧
    bits (wave (wave showAgain)) = (true, true, true) ∧
    read (wave (wave showAgain)) "saved" = some 7 := by
  repeat' constructor

theorem off :
    bits transient = (false, true, false) ∧ savedRequest transient = some (some (.number 7)) ∧
    bits (wave transient) = (false, false, true) ∧
    bits (wave (wave transient)) = (false, false, false) ∧
    (wave (wave transient)).data.core.fields.read "price" = some (.number 7) ∧
    read (wave (wave transient)) "price" = none ∧
    read (wave (wave transient)) "saved" = some 7 ∧
    read (wave (wave transient)) "copy" = none ∧
    bits absent = (false, false, false) ∧
    (wave absent).data.core.fields.read "price" = none ∧
    read (wave absent) "saved" = none := by
  repeat' constructor

-- Compare each finite observation to its value; reducing two nested
-- histories against each other would expand unrelated stored fields.
private theorem check (s : S) (m p f : Bool) (v : Option Nat)
    (stable : bits (finish g (wave s).flags (wave s).data) = (m, p, f))
    (now : bits (wave s) = (m, p, f))
    (prior : (bits s).2.1 = p)
    (seen : read s "price" = v) (latest : read (wave s) "price" = v) :
    wave (wave s) = wave s :=
  quiet s (stable.trans now.symm) ((congrArg (fun b => b.2.1) now).trans prior.symm)
    (latest.trans seen.symm)

theorem initialFixed :
    wave (wave supplied) = wave supplied ∧ wave base = base :=
  ⟨check supplied true true true (some 7) rfl rfl rfl rfl rfl,
    check missing true true true (some 7) rfl rfl rfl rfl rfl⟩

theorem clearFixed : wave (wave cleared) = wave cleared :=
  check cleared true true false none rfl rfl rfl rfl rfl

theorem hideFixed : wave (wave (wave hide)) = wave (wave hide) :=
  check (wave hide) false false false none rfl rfl rfl rfl rfl

theorem returnFixed : wave (wave (wave showAgain)) = wave (wave showAgain) :=
  check (wave showAgain) true true true (some 7) rfl rfl rfl rfl rfl

theorem offFixed :
    wave (wave (wave transient)) = wave (wave transient) ∧
    wave (wave absent) = wave absent :=
  ⟨check (wave transient) false false false none rfl rfl rfl rfl rfl,
    check absent false false false none rfl rfl rfl rfl rfl⟩

private theorem startOther (x : Object String (Input Nat)) (k : String) (p : k ≠ "price") :
    (start x).data.core.fields.read k = (x.read k).bind Input.overwrite :=
  (Object.read_write_of_ne _ _ _ p).trans (Input.read_overwrite_object x k)

-- Equal stored objects and empty histories do not determine the gates at
-- state zero. One run received the price before the gates, one after.
theorem firstDifference :
    supplied.data = missing.data ∧ supplied.flags ≠ missing.flags := by
  have same : supplied.data.core.fields = missing.data.core.fields := by
    apply Object.ext
    intro k
    by_cases p : k = "price"
    · subst k; exact Eq.trans (b := some (.number 7)) rfl rfl
    exact (startOther _ k p).trans ((congrArg (fun v => v.bind Input.overwrite)
      (Object.read_write_of_ne (input 1 1) _ (some (.number 7)) p)).trans (startOther _ k p).symm)
  refine ⟨congrArg (fun f => (⟨⟨f, Object.empty⟩, []⟩ : Wave.Recurrence.Inject.Ordered.State Nat))
    same, ?_⟩
  intro eq
  have he := congrArg (fun x => Checks.Schema.Activity.active gates x "detail") eq
  exact Bool.false_ne_true he.symm

private def unchanged (s t : S) : Prop :=
  ∀ k : String, k ≠ "on" → k ≠ "price" → k ≠ "copy" → k ≠ "saved" →
    s.data.core.fields.read k = t.data.core.fields.read k

private theorem next {s t : S} (h : unchanged s t) : unchanged (wave s) t :=
  fun k no np nc ns => (outside s k np ns nc).trans (h k no np nc ns)

private theorem switch {s t : S} (n : Nat) (h : unchanged s t) :
    unchanged (edit s "on" (.number n)) t :=
  fun k no np nc ns => (outsideEdit s k _ _ np no).trans (h k no np nc ns)

private theorem back (s : S) (fixed : wave s = s) (flags : bits s = (true,true,true))
    (on : s.data.core.fields.read "on" = some (.number 1))
    (price : s.data.core.fields.read "price" = some (.number 7))
    (copy : s.data.core.fields.read "copy" = some (.number 7))
    (saved : s.data.core.fields.read "saved" = some (.number 7))
    (rest : unchanged s base) : s = base := by
  apply sameFixed fixed initialFixed.2 (flags.trans rfl)
  apply Object.ext
  intro k
  by_cases no : k = "on"
  · subst k; exact on.trans rfl
  by_cases np : k = "price"
  · subst k; exact price.trans rfl
  by_cases nc : k = "copy"
  · subst k; exact copy.trans rfl
  by_cases ns : k = "saved"
  · subst k; exact saved.trans rfl
  exact rest k no np nc ns

theorem sameSettlement : wave supplied = base := by
  apply back _ initialFixed.1 rfl rfl rfl rfl rfl
  intro k _ np nc ns
  exact (outside supplied k np ns nc).trans
    ((congrArg (fun d => d.core.fields.read k) firstDifference.1).trans
      (outside missing k np ns nc).symm)

theorem roundTrip : wave (wave showAgain) = base := by
  have editPrice : unchanged cleared base :=
    fun k _ np _ _ => outsideEdit base k _ _ np np
  have closing := switch 0 (next editPrice)
  have opening := switch 1 (next (next closing))
  exact back _ returnFixed rfl rfl rfl rfl rfl (next (next opening))

#print axioms first
#print axioms clearing
#print axioms hiddenRecord
#print axioms returnCall
#print axioms off
#print axioms initialFixed
#print axioms clearFixed
#print axioms hideFixed
#print axioms returnFixed
#print axioms offFixed
#print axioms firstDifference
#print axioms sameSettlement
#print axioms roundTrip

private def row (label : String) (i : Nat) (s : S) :=
  let bit := fun b : Bool => if b then "1" else "0"
  let num := Price.number
  let showKey := fun k => num (read s k)
  let raw := fun v => num (numericReading StructureChain.rule v)
  let write := fun v : Option (Option (Value Nat)) => (v.map raw).getD "-"
  let (mode, price, detailOn) := bits s
  "| " ++ String.intercalate " | " [label, toString i, showKey "on", bit mode, bit price,
    bit detailOn, raw (s.data.core.fields.read "price"), showKey "price", showKey "copy",
    showKey "saved", (s.data.previous.head?.map num).getD "-",
    write (copyRequest s), write (savedRequest s)] ++ " |"

-- Cache only for display. The equality below includes the histories and gates.
private def cache (s : S) : S :=
  let fields := ["on", "mode", "price", "copy", "saved"].foldl
    (fun o k => o.write k (o.read k)) s.data.core.fields
  let last := s.data.core.last.write "copy" (s.data.core.last.read "copy")
  {s with data.core := ⟨fields, last⟩}

private theorem cache_eq (s : S) : cache s = s := by simp [cache]

private def trace :=
  let atWave := fun s => cache (wave s)
  let a := cache supplied
  let b := cache missing
  let b1 := atWave b
  let c := cache (edit b1 "price" .undefined)
  let c1 := atWave c
  let h := cache (edit c1 "on" (.number 0))
  let h1 := atWave h
  let h2 := atWave h1
  let t := cache (edit h2 "on" (.number 1))
  let t1 := atWave t
  let u := cache transient
  let u1 := atWave u
  let v := cache absent
  [[a, atWave a], [b, b1], [c, c1], [h, h1, h2], [t, t1, atWave t1],
    [u, u1, atWave u1], [v, atWave v]]

theorem trace_eq : trace =
    [[supplied, wave supplied], [missing, base], [cleared, wave cleared],
     [hide, wave hide, wave (wave hide)], [showAgain, wave showAgain, wave (wave showAgain)],
     [transient, wave transient, wave (wave transient)], [absent, wave absent]] := by
  simp only [trace, cache_eq]
  rfl

#print axioms trace_eq

-- Each prefix ends at the fixed point proved above.
#eval IO.println (
  let header := ["input", "wave", "on", "mode active", "price active", "detail active",
    "stored price", "price", "copy", "saved", "last inject", "write copy", "write saved"]
  let labels := ["A. initial price = 7", "B. initial without price", "B. price.setValue(undefined)",
    "B. on.setValue(0)", "B. on.setValue(1)", "C. initial on = 0, mode = 1",
    "D. initial on = 0, mode = 0"]
  let rows := (labels.zip trace).flatMap fun (label, states) =>
    states.zipIdx.map fun (s, i) => row (if i = 0 then label else "") i s
  String.intercalate "\n" (
    ["| " ++ String.intercalate " | " header ++ " |",
     "| " ++ String.intercalate " | " (header.map fun _ => "---") ++ " |"] ++ rows))

end Checks.Scenes.DefaultPrice
