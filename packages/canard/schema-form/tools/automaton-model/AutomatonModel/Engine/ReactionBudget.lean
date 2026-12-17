import AutomatonModel.Engine.Injections

namespace AutomatonModel.Engine
open Shape (Slot)

def Work.admit (w : Work) (places : List Place) (members : List AttachedRule) : Except FailureCause Work :=
  match w.budget.admit (members.map (·.reaction w places)) with
  | .ok budget => .ok { w with budget, caused := [] }
  | .error refused => .error (.reactionLimit refused)

private def newSources (before after : Work) : List (Slot × List Lifetime) :=
  (after.state.cells.filter (fun c => (before.state.cell c.1).isNone)).map (·.1, []) ++
  (after.overlay.sources.filter (fun source =>
    !before.overlay.sources.any (fun old => old.slot == source.slot && old.scope == source.scope))).map
      (fun source => (source.slot, source.scope))

def Work.inheritWrite (before after : Work) (places : List Place) (ancestry : Ancestry) : Work :=
  if after.log.length == before.log.length then after else
    let newPlaces := places.filterMap fun p =>
      if !before.state.wasThere p && (before.budget.lineage.lookup p.lineage).isNone then
        some (p.slot, after.state.replacementScope p.lineage)
      else none
    let born := newSources before after ++ newPlaces
    let births := after.budget.births ++ born.map (·, ancestry)
    let bookkeeping := { after with
      budget := { after.budget with births }, caused := after.caused.join ancestry }
    bookkeeping.inheritSolved places

def offerDefault (F : Form) (w : Work) (places : List Place) (member : AttachedRule) (value : Data) :
    Except FailureCause Work := do
  let admitted ← w.admit places [member]
  let written := giveDefault admitted places member value
  return admitted.inheritWrite written (written.project F) (admitted.budget.atLineage member.place.lineage)

def Form.firingInjections (F : Form) (w : Work) (places : List Place) : List AttachedRule :=
  if w.automatic then (F.injections places).filter (!w.injectionCurrent places ·) else []

def collectLayer (F : Form) (places : List Place) (w : Work) :
    Except FailureCause (Work × List ProposedWrite) := do
  let admitted ← w.admit places (F.firingInjections w places)
  collectInjections F places admitted

/--
Each admitted reaction advances its declaration's chain coordinate. A child created by a layer
inherits its parent or the layer's ancestry, and a layout has at most the authored instance bound.
This ceiling reserves room for the resulting forest and for defaults that give no value.
-/
def Form.settlementBound (F : Form) (w : Work) : Nat :=
  let rules := F.declarations.foldl (fun count d => count + d.rules.length) 0
  let sites := F.instanceBound w
  let fanout := sites * (rules + 1) + 2
  let height := Budget.chainLimit * rules + 2
  (w.state.lifetimes.length + sites + 1) * fanout ^ height

end AutomatonModel.Engine
