import Checks.Recurrence.Fragments.Inject.Active.Laws
import Checks.Schema.Field

namespace Checks.Scenes.InjectReturn

open Wave.Algebra
open Wave.Recurrence.Inject (State initial)
open Wave.Recurrence.Inject.Active

private def onValue : Nat := 1
private def target := "result"

def control : Binding Nat where
  rule := Checks.Schema.Field.numeric
  gate := ⟨"on", fun v => decide (v = some onValue)⟩
  handler := ⟨"source", fun value _ => Object.empty.write target (some (value.map Value.number))⟩

private def schema := String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ control.gate.source ++ ": { type: 'number' },",
  "    " ++ control.handler.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        active: '../" ++ control.gate.source ++ " === " ++ toString onValue ++ "',",
  "        inject: value => ({ '../" ++ target ++ "': value })",
  "      }",
  "    },",
  "    " ++ target ++ ": { type: 'number' }",
  "  }",
  "}", ""]

#guard (include_str "InjectReturn.js") == schema

def load : State Nat := initial ((Object.empty.write "on" (some (.number 1))).write
  "source" (some (.number 7)))
def base := step control load

private def merge (s : State Nat) (key : String) (n : Nat) :=
  submit control s (Object.empty.write key (some (.number n)))

-- Two branches starting from the same settled state.
def kept := merge base target 99
def hidden := merge base "on" 0
def edited := merge (step control hidden) target 99
def shown := merge edited "on" 1

private theorem onlyResult (s : State Nat) (k : String) (h : k ≠ target) :
    (writes control s).read k = none := by
  unfold writes Wave.Recurrence.Inject.writes
  split
  · split
    · exact Object.read_write_of_ne _ _ _ h
    · rfl
  · rfl

theorem oneWave (s : State Nat) : step control (step control s) = step control s :=
  settled_after_step control s (onlyResult s _ (by decide)) (onlyResult s _ (by decide))

private theorem pending (s : State Nat) (diff : s.previous ≠ observation control s) :
    step control s ≠ s := by
  intro fixed
  exact diff ((congrArg State.previous fixed).symm.trans (remember control s))

theorem firstFixed :
    step control load ≠ load ∧ step control kept = kept ∧
    step control hidden ≠ hidden ∧ step control edited = edited ∧
    step control shown ≠ shown := by
  have empty : base.core.last = Object.empty := by
    apply Object.ext
    intro k
    rfl
  have emptyOff : edited.core.last = Object.empty := by
    change (step control hidden).core.last = _
    rw [(inactive control hidden rfl).2.2.1]
    exact empty
  exact ⟨pending load (by decide), (fixed_iff control kept empty).mpr (by decide),
    pending hidden (by decide), (fixed_iff control edited emptyOff).mpr (by decide),
    pending shown (by decide)⟩

theorem frozen :
    observation control hidden = none ∧ fires control hidden = false ∧
    (step control hidden).previous = none ∧
    edited.core.fields.read "source" = some (.number 7) ∧
    observation control edited = none ∧ fires control edited = false ∧
    shown.core.fields.read "source" = some (.number 7) :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem rootOnReturn :
    Wave.Recurrence.Inject.rootValue (graph control edited.core.fields) edited "source" = none ∧
    Wave.Recurrence.Inject.rootValue (graph control shown.core.fields) shown "source" = some 7 :=
  ⟨root_source control edited, root_source control shown⟩

#print axioms rootOnReturn

theorem returnCall :
    fires control shown = true ∧ (writes control shown).read target = some (some (.number 7)) ∧
    (step control shown).core.fields.read target = some (.number 7) := by
  have h := reappears control edited rfl (Object.empty.write "on" (some (.number 1))) (by
    rw [firstFixed.2.2.2.1]
    rfl)
  rw [firstFixed.2.2.2.1] at h
  exact ⟨h, rfl, rfl⟩

private theorem other (s : State Nat) (k child : String) (n : Nat) (h : k ≠ child)
    (outside : k ≠ "source") :
    (merge s child n).core.fields.read k = s.core.fields.read k := by
  simp only [merge, submit, Wave.Schema.Controls.mergeControlled, Wave.Schema.Controls.reconcile]
  rw [Object.read_write_of_ne _ _ _ (show k ≠ control.handler.source from outside)]
  exact Input.read_merge_omitted (some (.object s.core.fields)) _ k
    (by simp [Object.read_write_at, h])

-- The same entire stored object can have a different next injection.
theorem sameFields : kept.core.fields = shown.core.fields := by
  apply Object.ext
  intro k
  by_cases ho : k = "on"
  · subst k
    exact Eq.trans (b := some (.number 1)) rfl rfl
  by_cases hs : k = "source"
  · subst k
    exact Eq.trans (b := some (.number 7)) rfl rfl
  by_cases hr : k = target
  · subst k
    exact Eq.trans (b := some (.number 99)) rfl rfl
  unfold shown edited kept
  rw [other _ _ _ _ hr hs, other _ _ _ _ ho hs, other _ _ _ _ hr hs,
    (inactive control hidden rfl).2.2.1]
  exact (other base k "on" 0 ho hs).symm

theorem differentCalls :
    kept.previous = some (some 7) ∧ shown.previous = none ∧
    fires control kept = false ∧ fires control shown = true ∧
    (step control kept).core.fields.read target = some (.number 99) ∧
    (step control shown).core.fields.read target = some (.number 7) :=
  ⟨rfl, rfl, rfl, returnCall.1, by rw [firstFixed.2.1]; rfl, returnCall.2.2⟩

-- Both declarations use control.handler. The caller supplies the new
-- declaration's first observation without hiding or recreating the field.
theorem changeDeclaration :
    let fresh := {kept with previous := none}
    let next := step control fresh
    enabled control kept.core.fields = true ∧
    enabled control next.core.fields = true ∧
    kept.core = fresh.core ∧ step control kept = kept ∧
    fires control kept = false ∧ fires control fresh = true ∧
    fresh.core.fields.read target = some (.number 99) ∧
    next.core.fields.read target = some (.number 7) ∧
    (∀ k, k ≠ target → next.core.fields.read k = kept.core.fields.read k) ∧
    next ≠ fresh ∧ fires control next = false ∧ step control next = next := by
  intro fresh next
  refine ⟨rfl, rfl, rfl, firstFixed.2.1, rfl, rfl, rfl, rfl, ?_,
    pending fresh (by decide), rfl, oneWave fresh⟩
  intro k otherKey
  unfold next
  rw [read_step, onlyResult _ k otherKey]
  rfl

#print axioms changeDeclaration

#print axioms oneWave
#print axioms firstFixed
#print axioms frozen
#print axioms returnCall
#print axioms sameFields
#print axioms differentCalls

private def number (n : Option Nat) := (n.map toString).getD "undefined"

private def row (label : String) (s : State Nat) (wave : Nat) : String :=
  let cell := fun k => number (Wave.Schema.Controls.numericReading control.rule
    (s.core.fields.read k))
  let raw := match s.core.fields.read control.handler.source with
    | some (.number n) => toString n
    | none => "undefined"
    | _ => "non-numeric"
  let now := observation control s
  let visible := (now.map number).getD "inactive"
  let previous := (s.previous.map number).getD "-"
  let call := if fires control s then visible else "-"
  let write := match (writes control s).read target with
    | none => "-"
    | some none => "undefined"
    | some (some (.number n)) => toString n
    | _ => "non-numeric"
  let settled := if now == s.previous then "yes" else "no"
  "| " ++ String.intercalate " | " [label, toString wave, cell "on", raw, visible,
    cell target, previous, call, write, settled] ++ " |"

private def rows (label : String) (s : State Nat) : List String :=
  let first := row label s 0
  if observation control s == s.previous then [first]
  else [first, row "" (step control s) 1]

def table := String.intercalate "\n" (
  ["| input | wave | on | stored source | source | result | last source | inject | write result | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {on: 1, source: 7}" load ++
  rows "A. merge {result: 99}" kept ++
  rows "B. merge {on: 0}" hidden ++
  rows "B. merge {result: 99}" edited ++
  rows "B. merge {on: 1}" shown)

#eval IO.println table

#eval IO.println <| String.intercalate "\n" (
  ["| input | wave | on | stored source | source | result | last source | inject | write result | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {on: 1, source: 7}" load ++
  rows "merge {result: 99}" kept ++
  rows "same declaration" kept ++
  rows "new declaration" {kept with previous := none})

end Checks.Scenes.InjectReturn
