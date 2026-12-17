import AutomatonModel.Engine.Operation
import AutomatonModel.Engine.HeldValues

/-!
Declaration order chooses the first selected kind and orders members inside a loop. Defaults and
handlers use their declaration order and then the current numeric positions of their array items.
An injection layer installs entries in that order after collecting all of them from one solution.
-/
