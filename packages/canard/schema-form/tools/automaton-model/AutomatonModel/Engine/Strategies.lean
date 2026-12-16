import AutomatonModel.Engine.RuleWrites

namespace AutomatonModel.Engine
open Shape (Slot)

def State.wasBranch (s : State) (p : Place) : Bool :=
  s.lifetimes.any fun old => old.slot == p.slot && old.kind == p.kind && !old.terminal

private def GateMemo.sameTarget (a b : GateMemo) : Bool :=
  a.slot == b.slot && a.declaration == b.declaration

/-- The closing branch uses the working cells and the last registers of children
    that are no longer admitted in the terminal view. -/
def Form.closingBranch (F : Form) (w : Work) (p : Place) : List Place :=
  let gates := w.state.gates ++ w.baseline.gates.filter
    (fun old => !w.state.gates.any (·.sameTarget old))
  let atClose := { w.state with gates }
  let host := { p with output := { p.output with terminal := false } }
  host :: (F.branchChildren atClose w.overlay host).flatMap fun (slot, edge) =>
    F.expandWithin atClose w.overlay (F.select atClose) F.depth slot
      (p.pattern ++ [edge]) host.lineage

def Place.beforeOmission (p : Place) : Place :=
  { p with output := { p.output with options := { p.output.options with
      omitEmpty := some false, omitTrailingEmpty := some false } } }

def Work.closingPayload (F : Form) (base solved : Work) (p : Place) : PackedSource :=
  let source := base.state.readCell base.overlay p
  let stamp := (source.map fun c => (c.cause, c.wave)).getD (0, 0)
  let payload := if base.wholeWrites.contains p.slot then base.state.rawOwn p.slot source
    else
      let branch := (F.closingBranch solved p).map Place.beforeOmission
      ((solved.state.outputs branch solved.overlay).lookup p.slot).getD .absent
  ⟨⟨stamp, p.slot, payload⟩, base.state.rawSources.countP (RawSource.atStamp p.slot stamp)⟩

/-- Packing changes the reading during the solve. Retirement belongs to publication. -/
def Place.retiresPacked (p : Place) (before : State) (slot : Slot) : Bool :=
  p.endsSource before slot ||
    (p.slot == slot && !(before.lifetimes.any (·.slot == p.slot)))

def Work.packClosures (F : Form) (w : Work)
    (solveBranches : Work → List Place → Except FailureCause Work) (mayClose : Bool) : Work :=
  let base := { w with overlay := { w.overlay with packs := [], endedPacks := [] } }
  let projected := if mayClose || !w.state.packedSources.isEmpty then base.project F else []
  let endedPacks := (w.state.packedSources.filter (fun packed =>
    projected.any (·.retiresPacked w.baseline packed.slot))).map (·.slot)
  let new := projected.filter fun p =>
    p.wholeContainer && !w.baseline.holdsTerminal p.slot && w.baseline.wasBranch p &&
    (w.state.replacementScope p.lineage).isEmpty
  let toSolve := new.filter (!base.wholeWrites.contains ·.slot)
  let shadow := if toSolve.isEmpty then .ok base else solveBranches base toSolve
  let packs := match shadow with
    | .ok read => new.map (fun p => base.closingPayload F read p)
    | .error _ => []
  let failure := match shadow with
    | .ok _ => none
    | .error cause => some ⟨FailureCause.closingBranch cause, fun _ no => nomatch no⟩
  { base with overlay := { base.overlay with packs, endedPacks }, closureFailure := failure }

end AutomatonModel.Engine
