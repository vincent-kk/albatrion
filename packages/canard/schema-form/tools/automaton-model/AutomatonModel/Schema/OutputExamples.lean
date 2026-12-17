import AutomatonModel.Schema.OutputScenes
import AutomatonModel.Engine.OutputIdentityProofs

namespace AutomatonModel.Schema.OutputExamples
open Engine Hard Scenes

-- Loading after the old extent ended demonstrates the correspondence for fresh item numbers.
#guard (compile OutputScenes.safeReload).toOption.any fun c =>
  let before := (step c.form {} (load [("rows", .arr [num 1, num 2]), ("label", str "A")])).state
  let emptied := (step c.form before (.clear (at_ "rows"))).state
  let result := step c.form emptied (.load before.out.toTree)
  let after := result.state
  let moved := fun id : Nat => id + 2
  result.isFinished &&
    after.live == before.live.map (Place.renameItems moved) &&
    after.rawAssociations == before.rawAssociations.map
      (fun (slot, value) => (slot.renameItems moved, value)) &&
    before.live.all (fun p =>
      (after.readCell {} (p.renameItems moved)).map ReadCell.content ==
        ((before.readCell {} p).map ReadCell.content).map (Content.renameItems moved)) &&
    before.live.all (fun p =>
      after.rawOwn (p.slot.renameItems moved) (after.readCell {} (p.renameItems moved)) ==
        before.rawOwn p.slot (before.readCell {} p))

end AutomatonModel.Schema.OutputExamples
