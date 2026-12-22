import Wave.Algebra.Input.ObjectPath.Laws
import Wave.Algebra.Value.Laws
import Wave.Algebra.Value.Protection.Overlap
import Wave.Schema.Controls.Laws
import Wave.Schema.Lifecycle.Array.Laws
import Wave.Schema.Lifecycle.Reset.Laws
import Wave.StepWave.Form.Binding.RefOrder
import Wave.StepWave.Form.Input.EntryDefaults
import Wave.StepWave.Form.Input.RowTransition
import Wave.StepWave.Form.Laws.GuardedRun
import Wave.StepWave.Form.Laws.Occurrences
import Wave.StepWave.Form.Laws.Overwrite
import Wave.StepWave.Form.Laws.Removal
import Wave.StepWave.Form.Laws.Routing
import Wave.StepWave.Form.Laws.Schedule
import Wave.StepWave.Form.Laws.Traversal
import Wave.StepWave.Form.Laws.Triggers
import Wave.StepWave.Form.Settlement.Rest
import Wave.StepWave.Form.Structure.ReferenceBound
import Wave.StepWave.Form.Structure.TagSelection

/-!
# step-wave-engine

A program interprets a finite field tree through a schema graph. Use
`boot` for initialization and reset, `edit` for a nested object command,
and `attempt` for a prepared atomic input with a finite observation cover.
All three use the same checked wave and the same bounded search.

The outer `none` is wave exhaustion. The inner `none` is structural failure.
Only `some (some t)` publishes a new settled frame. Keep the result of the
attempt when using `retain` to obtain the form available to the next input.
The stored initial input is also the reset input.
-/

namespace Wave.StepWave.Engine

export Tree (Addr Raw)
export Integrated (Channel numeric values)
export Form (Schema Program Layout Edit Method Destination)
export Form.ObjectRoute (Command)
export Form.Program (checked stable)
export Form.Transition (Frame prepared attempt boot edit)
export Form.Boundary (root live field publicField)
export Form.Recovery (Saved retain start change reset outcome)
export Form.Rest (save load)

end Wave.StepWave.Engine
