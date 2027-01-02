import Wave.Schema.Controls.Basic

namespace Wave.Recurrence

open Wave.Algebra

/-- A subscribed formula sees only its own input. On entry, compute for
    an empty target. Thereafter only a changed reading triggers a write.
    None skips the write; some none clears the target. -/
def answer {N A : Type} [DecidableEq A] (eval : A → Option N)
    (last : Option A) (now : A) (target : Option (Value N)) :
    Option (Option N) :=
  if last = some now then none
  else if last.isSome || target.isNone then some (eval now)
  else none

end Wave.Recurrence
