import AutomatonModel.Engine.Defaults

namespace AutomatonModel.Engine
open Shape (Slot)

structure ProposedWrite where
  slot : Slot
  value : Data
  rule : RuleId
  lineage : List Lifetime

structure InjectionLayer where
  working : Work
  entries : List ProposedWrite := []

def Form.injections (F : Form) (places : List Place) : List AttachedRule :=
  (F.attachedRules places).filter fun member => match member.rule.kind with
    | .inject _ => true
    | _ => false

structure InjectionSnapshot where
  work : Work
  places : List Place
  published : Data

def Work.injectionSnapshot (w : Work) (places : List Place) : InjectionSnapshot :=
  ⟨w, places, w.state.publishedFrom places w.overlay⟩

def InjectionSnapshot.read (snapshot : InjectionSnapshot) (slot : Slot) (ref : Ref) : Reading :=
  snapshot.work.state.readUsing snapshot.places snapshot.work.overlay snapshot.published slot ref

def InjectionSnapshot.memo (snapshot : InjectionSnapshot) (member : AttachedRule) : Memo :=
  Memo.forPlace member.place member.id [snapshot.read member.place.slot (.value 0 [])]

def Work.injectionMemo (w : Work) (places : List Place) (member : AttachedRule) : Memo :=
  (w.injectionSnapshot places).memo member

def Work.oldReaction (w : Work) (p : Place) (id : Nat × Nat) : Option Memo :=
  let history := if (w.state.replacementScope p.lineage).isEmpty then w.state.reactions
    else w.scopedReactions
  history.find? (·.matches p id)

def InjectionSnapshot.current (snapshot : InjectionSnapshot) (member : AttachedRule) : Bool :=
  (snapshot.work.oldReaction member.place member.id).any (·.seen == (snapshot.memo member).seen)

def Work.injectionCurrent (w : Work) (places : List Place) (member : AttachedRule) : Bool :=
  (w.injectionSnapshot places).current member

/-- All arguments to one layer come from its shared solved snapshot. -/
def InjectionSnapshot.gather (snapshot : InjectionSnapshot) (layer : InjectionLayer)
    (member : AttachedRule) : Except FailureCause InjectionLayer :=
  match member.rule.kind with
  | .inject target => do
    let p := member.place
    if !snapshot.work.automatic || snapshot.current member then return layer
    let inputs := snapshot.read p.slot (.value 0 []) :: member.rule.formula.reads.map (snapshot.read p.slot)
    let key := ⟨p.slot, member.id.1, some member.id.2⟩
    let answer ← (member.rule.formula.run inputs).checked key
    let id := (p.slot, member.id)
    let layer := { layer with working := layer.working.report (.injection id) }
    match answer, target with
    | .set (some v), .value up path =>
      return { layer with entries := layer.entries ++ [ProposedWrite.mk (descend (climb up p.slot) path) v id p.lineage] }
    | _, _ => return layer
  | _ => .ok layer

def gatherInjection (w : Work) (places : List Place) (layer : InjectionLayer)
    (member : AttachedRule) : Except FailureCause InjectionLayer :=
  (w.injectionSnapshot places).gather layer member

theorem Work.snapshot_gather (w : Work) (places : List Place) :
    (w.injectionSnapshot places).gather = gatherInjection w places := rfl

theorem Work.snapshot_current (w : Work) (places : List Place) :
    (w.injectionSnapshot places).current = w.injectionCurrent places := rfl

def Memo.subscription (memo : Memo) : Lifetime × (Nat × Nat) :=
  (⟨memo.slot, memo.pattern, memo.kind, false⟩, memo.rule)

def Memo.alreadyRecorded (before : List Memo) (latest : Memo) : Bool :=
  (before.find? (·.subscription == latest.subscription)) == some latest

/-- Reobserving the same subscriptions preserves the stored list, including across a type change. -/
def updateReactions (before observed : List Memo) : List Memo :=
  if observed.all (Memo.alreadyRecorded before) then before else
    observed ++ before.filter fun old => !observed.any
      (fun m => old.slot == m.slot && old.kind == m.kind && old.rule == m.rule)

def InjectionSnapshot.observations (snapshot : InjectionSnapshot) (members : List AttachedRule)
    (replacement : Bool) : List Memo :=
  (members.filter fun m => (!(snapshot.work.state.replacementScope m.place.lineage).isEmpty) == replacement).map
    snapshot.memo

def Work.injectionObservations (w : Work) (places : List Place) (members : List AttachedRule)
    (replacement : Bool) : List Memo :=
  (w.injectionSnapshot places).observations members replacement

/-- The collected writes are applied only after every firing has read its inputs. -/
def collectInjections (F : Form) (places : List Place) (w : Work) :
    Except FailureCause (Work × List ProposedWrite) := do
  let members := F.injections places
  let snapshot := w.injectionSnapshot places
  let layer ← members.foldlM snapshot.gather { working := w }
  return ({ layer.working with
    state := { layer.working.state with
      reactions := updateReactions w.state.reactions (snapshot.observations members false) }
    scopedReactions := updateReactions w.scopedReactions (snapshot.observations members true)
    pauseReactions := updateReactions w.pauseReactions
      ((members.filter fun member => w.startedVisible member.place).map snapshot.memo) }, layer.entries)

end AutomatonModel.Engine
