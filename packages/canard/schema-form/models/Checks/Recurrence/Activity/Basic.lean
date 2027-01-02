import Checks.Schema.Activity.Basic

namespace Checks.Recurrence.Activity

open Wave.Schema Wave.Schema.Controls Checks.Schema.Activity

-- No intervening writes, defaults, entries with new storage or removals.
-- The number of evaluations is explicit. This is not an inner settling loop.
def run {N : Type} (rule : Interpretation N) (g : Gates N) (f : Fields N)
    (x : Flags g) : Nat → Flags g
  | 0 => x
  | n + 1 => evaluate rule g f (run rule g f x n)

end Checks.Recurrence.Activity
