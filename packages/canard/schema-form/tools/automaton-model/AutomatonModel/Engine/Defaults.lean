import AutomatonModel.Engine.Solve

namespace AutomatonModel.Engine
open Shape (Slot)

structure AttachedRule where
  place : Place
  id : Nat × Nat
  rule : Rule

/-- Declaration order precedes nested item position, then the rule's order in the declaration. -/
def Form.attachedRules (F : Form) (places : List Place) : List AttachedRule :=
  F.declarations.zipIdx.flatMap fun (d, declaration) =>
    places.flatMap fun place =>
      if place.selected.contains declaration then
        d.rules.zipIdx.filterMap fun (rule, index) =>
          if F.ruleApplies place.selected declaration index rule then some ⟨place, (declaration, index), rule⟩ else none
      else []

def AttachedRule.reaction (w : Work) (places : List Place) (member : AttachedRule) : Reaction :=
  let members := Form.selectedOrders w.state w.overlay places
  ⟨(member.place.slot, member.id), member.place.lineage, typedPath members member.place.slot⟩

private def overlaps (a b : Slot) : Bool := a.isWithin b || b.isWithin a

def eligibleDefaults (F : Form) (w : Work) (places : List Place) : List AttachedRule :=
  let s := w.state
  (F.attachedRules places).filter fun member =>
    let p := member.place
    match member.rule.kind with
    | .default => !s.wasThere p && !w.triedDefaults.contains (p.slot, member.id) &&
      !w.defaulted.contains (p.slot, p.pattern, p.kind) && w.defaultMayFill p
    | _ => false

private def defaultInputs (equations : Array Equation) (rows : Array (List Nat))
    (candidate : AttachedRule) : List Slot :=
  let p := candidate.place
  let caller : Equation := {
    key := ⟨p.slot, candidate.id.1, some candidate.id.2⟩
    kind := p.kind
    reads := candidate.rule.formula.reads
    body := .formula candidate.rule.formula.run }
  let feeds := (equations.toList.zipIdx.filterMap fun (e, index) =>
    if caller.readsEquation e || e.key.slot == p.slot then some index else none).flatMap (reachable rows)
  let direct := candidate.rule.formula.reads.filterMap (Ref.target p.slot)
  direct ++ feeds.eraseDups.flatMap fun index => (equations[index]?).toList.flatMap fun eq =>
    eq.reads.filterMap (Ref.target eq.key.slot)

/-- A default waits for an enclosing fill and for reads of its candidacy or proposal. -/
def defaultWaitsFor (candidate other : AttachedRule) (influences : List Slot) : Bool :=
  let target := candidate.place.slot
  let source := other.place.slot
  target != source && (target.isWithin source || influences.any (overlaps source))

/-- An inactive declaration can connect two ready defaults through its admission reads. -/
def Form.pendingDefaultOccurrences (F : Form) (w : Work) (places : List Place) : List AttachedRule :=
  let orders := Form.selectedOrders w.state w.overlay places
  F.declarations.zipIdx.flatMap fun (d, index) =>
    let candidates := F.bindingSlots d orders
    candidates.flatMap fun slot =>
      let p : Place := ⟨slot, w.state.patternOf F slot, d.kind, d.types, [index], [], {}⟩
      if w.state.wasThere p || w.defaulted.contains (p.slot, p.pattern, p.kind) then []
      else d.rules.zipIdx.filterMap fun (rule, order) =>
        match rule.kind with
        | .default => if w.triedDefaults.contains (slot, index, order) then none
          else some ⟨p, (index, order), rule⟩
        | _ => none

def defaultAnswer (w : Work) (places : List Place) (member : AttachedRule) :
    Except FailureCause (Option (AttachedRule × Data)) := do
  let p := member.place
  let key := ⟨p.slot, member.id.1, some member.id.2⟩
  let formula := member.rule.formula
  let answer ← (formula.run (formula.reads.map (w.read places p.slot))).checked key
  match answer with
  | .set (some value) =>
    if (w.source places p.slot).isNone &&
        w.read places p.slot (.value 0 []) == some value.forExpression then return none
    let proposal := w.writeAnswer places p.slot value w.state.clock (.default (p.slot, member.id))
    if proposal.log.length == w.log.length then return none else return some (member, value)
  | _ => return none

def firstDefault (places : List Place) :
    List AttachedRule → Work → Except FailureCause (Work × Option (AttachedRule × Data))
  | [], w => .ok (w, none)
  | member :: rest, w => do
    let answer ← defaultAnswer w places member
    let tried := { w with triedDefaults := (member.place.slot, member.id) :: w.triedDefaults }
    if answer.isSome then return (tried, answer) else firstDefault places rest tried

/-- Candidate defaults are tried in dependency order until one provides an effective value. -/
def nextDefault (F : Form) (w : Work) (places : List Place) :
    Except FailureCause (Work × Option (AttachedRule × Data)) := do
  if !w.automatic then return (w, none)
  let ready := eligibleDefaults F w places
  if ready.isEmpty then return (w, none)
  let equations := F.equations w.state w.overlay
  let rows := dependencyRows equations
  let active := fun (m : AttachedRule) => ready.any
    (fun r => r.place.slot == m.place.slot && r.id == m.id)
  let pending := ready ++ (F.pendingDefaultOccurrences w places).filter (!active ·)
  let indexed := pending.zipIdx
  let deps := (pending.map fun candidate =>
    let reads := defaultInputs equations rows candidate
    indexed.filterMap fun (other, index) =>
      if defaultWaitsFor candidate other reads then some index else none).toArray
  let some groups := components deps | .error .dependencyOrder
  firstDefault places ((groups.flatten.filterMap (pending[·]?)).filter active) w

def Work.finishDefault (working written : Work) (slot : Slot) : Work :=
  if written.log.length == working.log.length then written
  else
    let target := written.log[working.log.length]?.map (·.slot) |>.getD slot
    let marks := if working.isStartingAt slot then
      (written.log.drop working.log.length).map fun claim => (claim.slot, claim.cause, claim.wave)
      else []
    { written with
      wave := written.wave + 1
      freshDefault := some target
      omitted := written.omitted.filter (· != target)
      overlay := { written.overlay with initialDefaults := marks ++ written.overlay.initialDefaults } }

def giveDefault (w : Work) (places : List Place) (member : AttachedRule) (value : Data) : Work :=
  let slot := member.place.slot
  let working := { (w.report (.default (slot, member.id))) with
    defaulted := (slot, member.place.pattern, member.place.kind) :: w.defaulted }
  let written := working.writeAnswer places slot value w.state.clock (.default (slot, member.id))
  working.finishDefault written slot

end AutomatonModel.Engine
