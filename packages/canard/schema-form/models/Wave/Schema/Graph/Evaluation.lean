import Wave.Algebra.Value.Path.Basic

namespace Wave.Schema.Graph.Evaluation

open Wave.Algebra.Value.Path

abbrev Shape (D : Type) := List Step → Option (List D)

variable {D : Type}

def pick {T : Type} (offer : D → Option T) (x : Shape D) (p : List Step) :=
  (x p).bind fun ds => (ds.filterMap offer).getLast?

end Wave.Schema.Graph.Evaluation
