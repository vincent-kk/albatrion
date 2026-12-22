import Wave.Algebra.Value.Basic

namespace Wave.Recurrence.Inject

open Wave.Algebra

/-- Read an interpreted field using the observation channel. -/
abbrev RootValue (N : Type) := String → Option N

/-- Destination identifiers in handler return order, including repetitions.
    An omitted entry issues no request. A present entry with none clears its value. -/
abbrev Entries (N : Type) := List (String × Option (Value N))

end Wave.Recurrence.Inject
