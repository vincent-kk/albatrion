import Wave.Algebra.Value.Path.Basic

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path

abbrev Addr := List Step
abbrev Raw (N : Type) := Option (Value N)

end Wave.StepWave.Tree
