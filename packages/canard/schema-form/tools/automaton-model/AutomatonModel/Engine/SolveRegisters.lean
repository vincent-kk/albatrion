import AutomatonModel.Engine.Strategies
import AutomatonModel.Engine.ComponentFacts

namespace AutomatonModel.Engine
open Shape (Slot)

def Equation.gateAdmitted (e : Equation) (places : List Place) : Bool :=
  match e.key.slot with
  | .root => true
  | .prop parent _ => places.any fun p => p.slot == parent && !p.output.terminal && (p.kind == .object || (p.kind == .union && p.output.objectRoute))
  | .item parent _ | .vacant parent _ => places.any fun p => p.slot == parent && !p.output.terminal && (p.kind == .array || (p.kind == .union && p.output.arrayRoute))

def Equation.attached (e : Equation) (places : List Place) : Option Place :=
  places.find? fun p =>
    p.slot == e.key.slot && (p.selected.contains e.key.declaration && !e.blocked.any p.selected.contains)

def Work.priorFormula (w : Work) (p : Place) (id : Nat × Nat) : Option Memo :=
  if (w.state.replacementScope p.lineage).isEmpty then w.state.priorFormulaSubscription p id
  else w.scopedMemos.find? (·.matches p id)

private def Work.observedFormulaHere (held : Work) (p : Place) : Bool :=
  let observations := if (held.state.replacementScope p.lineage).isEmpty then held.state.memos
    else held.scopedMemos
  observations.any fun memo => memo.slot == p.slot && memo.pattern == p.pattern && memo.kind == p.kind

def Work.questionAt (held : Work) (p : Place) (id : Nat × Nat) (seen : List Reading)
    (ranked : Bool := false) : FormulaQuestion :=
  let previous := held.priorFormula p id
  let omitted := held.omitted.contains p.slot && !held.asked.contains (p.slot, id)
  let carriesSeed := held.baseline.seeds.contains p.slot
  let pastAppearance := held.state.wasThere p || held.observedFormulaHere p
  ⟨(p.slot, id), previous.map Memo.seen, seen,
    held.state.acceptsSource p held.overlay || (held.overlay.supplied.contains p.slot && !held.isStartingAt p.slot), omitted,
    ranked && pastAppearance && previous.isNone && !carriesSeed⟩

def Equation.question (e : Equation) (held w : Work) (p : Place) (index : Nat)
    (places : List Place) : FormulaQuestion :=
  held.questionAt p (e.key.declaration, index) (e.reads.map (w.read places p.slot)) e.ranked

private def Work.awaitingDefault (held : Work) (F : Form) (p : Place) : Bool :=
  !held.state.wasThere p && held.defaultMayFill p &&
    !held.defaulted.contains (p.slot, p.pattern, p.kind) &&
    F.declarations.zipIdx.any fun (d, k) =>
      p.selected.contains k && d.rules.zipIdx.any fun (rule, j) =>
        match rule.kind with
        | .default => F.ruleApplies p.selected k j rule && !held.triedDefaults.contains (p.slot, k, j)
        | _ => false

/-- The initial portion's containing defaults and child defaults get their turns before a formula. -/
def Work.defaultWaiting (held : Work) (F : Form) (p : Place) (places : List Place) : Bool :=
  held.awaitingDefault F p ||
    ((held.isStartingAt p.slot || held.initialScope.any (·.isWithin p.slot)) &&
      places.any fun candidate => candidate.slot != p.slot &&
        (p.slot.isWithin candidate.slot || candidate.slot.isWithin p.slot) &&
        held.awaitingDefault F candidate)

def Equation.consumed (e : Equation) (w : Work) (places : List Place) : Bool :=
  match e.body, e.key.rule with
  | .gate _, _ =>
    if !e.gateAdmitted places then (w.state.lookupGate e.key).all (! ·.enabled)
    else (w.state.lookupGate e.key).any (·.seen == e.reads.map (w.read places e.key.slot))
  | .formula _, some index =>
    match e.attached places with
    | none => true
    | some p =>
      (w.priorFormula p (e.key.declaration, index)).any (·.seen == e.reads.map (w.read places p.slot))
  | _, _ => true

def Equation.formulaPlace (e : Equation) (places : List Place) : Option (Place × RuleId) :=
  match e.body, e.key.rule with
  | .formula _, some i => (e.attached places).map fun p => (p, (p.slot, e.key.declaration, i))
  | _, _ => none

def Equation.isCurrent (e : Equation) (F : Form) (held w : Work) (places : List Place) : Bool :=
  let caller := e.formulaPlace places
  let omitted := w.automatic && caller.any fun (_, id) => w.omitted.contains id.1 && !w.asked.contains id
  let waiting := caller.any fun (p, id) => w.deferred.contains id && held.defaultWaiting F p places
  (e.consumed w places && !omitted) || waiting

def Work.finishFormula (working updated : Work) : Work :=
  if updated.log.length > working.log.length then { updated with wave := updated.wave + 1 } else updated

/-- A formula spends its question before any proposal, even when a load protects the held source. -/
def Work.applyFormula (w : Work) (places : List Place) (p : Place)
    (q : { q : FormulaQuestion // q.hasReason }) (answer : RuleAnswer) (target : Slot := p.slot) (ranked : Bool := false) : Work :=
  let question := q.val
  let working := (w.report (.formula q)).rememberFormula p question.id.2 question.seen ranked
  match answer with
  | .set (some value) =>
    let updated := working.writeAnswer places target value w.state.clock (.formula question.id)
    working.finishFormula updated
  | _ => working

inductive FormulaEffect where
  | deferred
  | observe (seen : List Reading)
  | answer (question : { q : FormulaQuestion // q.hasReason }) (answer : RuleAnswer)
  deriving DecidableEq

structure FormulaRegister where
  key : EquationKey
  place : Place
  owners : List Place
  target : Slot
  effect : FormulaEffect
  ranked : Bool := false
  deriving DecidableEq

/-- These registers are rebuilt from the sources entering this Solve whenever a proposal is withdrawn. -/
structure SolveFrame where
  form : Form
  mayClose : Bool
  solveBranches : Work → List Place → Except FailureCause Work := fun w _ => .ok w
  held : Work
  gates : List GateMemo
  formulas : List FormulaRegister := []
  charges : List (EquationKey × List Reading × Nat) := []
  stamps : List ComponentStamp := []

def FormulaRegister.install (w : Work) (r : FormulaRegister) : Work :=
  let id := (r.key.declaration, r.key.rule.getD 0)
  match r.effect with
  | .deferred => { w with deferred := (r.place.slot, id) :: w.deferred }
  | .observe seen => w.rememberFormula r.place id seen r.ranked
  | .answer q value => w.applyFormula r.owners r.place q value r.target r.ranked

def FormulaRegister.boundKey (r : FormulaRegister) (w : Work) (places : List Place) : EquationKey :=
  let slot := match r.target with
    | .vacant array index =>
      ((Form.selectedOrders w.state w.overlay places array)[index]?).map (.item array) |>.getD r.target
    | other => other
  { r.key with slot }

def SolveFrame.start (F : Form) (held : Work) : SolveFrame :=
  let previous := held.previousSolve.getD ⟨if held.isLoad then {} else held.entry, {}⟩
  let baseline := { previous.state.startWork false with overlay := previous.overlay }
  { form := F, mayClose := F.hasContainerStrategy, held := { held with deferred := [] }, gates := held.state.gates, stamps := baseline.stamps F }

def SolveFrame.render (frame : SolveFrame) : Work :=
  let claims := frame.formulas.foldl FormulaRegister.install
    { frame.held with state := { frame.held.state with gates := frame.gates } }
  claims.packClosures frame.form frame.solveBranches frame.mayClose

private def FormulaRegister.allocatesPosition (r : FormulaRegister) : Bool :=
  match r.target with
  | .vacant _ _ => true
  | _ => false

/-- Updating the answer of a provisionally allocated position preserves its allocation order. -/
def SolveFrame.setFormula (frame : SolveFrame) (key : EquationKey)
    (next : Option FormulaRegister) : SolveFrame :=
  let original := frame.formulas.find? (·.key == key)
  if original == next then frame else
    let formulas := if original.any FormulaRegister.allocatesPosition then
      frame.formulas.flatMap fun r => if r.key == key then next.toList else [r]
    else frame.formulas.filter (·.key != key) ++ next.toList
    { frame with formulas }

def SolveFrame.setGate (frame : SolveFrame) (key : EquationKey) (next : Option GateMemo) : SolveFrame :=
  let sameKey := fun g : GateMemo => g.slot == key.slot && g.declaration == key.declaration
  if frame.gates.find? sameKey == next then frame else
    { frame with gates := next.toList ++ frame.gates.filter (!sameKey ·) }

def SolveFrame.charge (frame : SolveFrame) (cyclic : Bool) (key : EquationKey) (seen : List Reading)
    (limit : Nat) : Except FailureCause SolveFrame :=
  if !cyclic then .ok frame else
    let old := frame.charges.lookup key
    if old.any (·.1 == seen) then .ok frame else
      let count := (old.map Prod.snd).getD 0 + 1
      if count > limit then .error (.equationLimit key) else
        .ok { frame with charges := (key, seen, count) :: frame.charges.filter (·.1 != key) }

def Equation.propose (e : Equation) (F : Form) (cyclic : Bool) (frame : SolveFrame) :
    Except FailureCause SolveFrame := do
  let w := frame.render
  if let some failure := w.closureFailure then throw failure.val
  let places := w.project F
  match e.body, e.key.rule with
  | .gate test, _ =>
    if !e.gateAdmitted places then return frame.setGate e.key none else
      let seen := e.reads.map (w.read places e.key.slot)
      let charged ← frame.charge cyclic e.key seen F.limit
      match test seen with
      | .threw => .error (.expressionThrew e.key)
      | .selected enabled =>
        return charged.setGate e.key (some ⟨e.key.slot, e.key.declaration, seen, enabled⟩)
  | .formula run, some index =>
    let candidate := frame.formulas.find? (fun r => r.boundKey w places == e.key)
    let target := (candidate.map (·.target)).getD e.key.slot
    let key := { e.key with slot := target }
    match e.attached places with
    | none => return frame.setFormula key none
    | some p =>
      let q := e.question frame.held w p index places
      let charged ← frame.charge cyclic key q.seen F.limit
      let retain := fun effect =>
        charged.setFormula key (some ⟨key, p, places.filter (fun a => p.slot.isWithin a.slot), target, effect, e.ranked⟩)
      if frame.held.freshDefault == some p.slot || e.silent || !frame.held.automatic then
        return retain (.observe q.seen)
      else if reason : q.shouldAsk = true then
        if frame.held.defaultWaiting F p places then return retain .deferred else
          let answer ← (run q.seen).checked e.key
          return retain (.answer ⟨q, q.shouldAsk_iff.mp reason⟩ answer)
      else if q.prior.isNone then return retain (.observe q.seen)
      else return charged.setFormula key none
  | _, _ => return frame

end AutomatonModel.Engine
