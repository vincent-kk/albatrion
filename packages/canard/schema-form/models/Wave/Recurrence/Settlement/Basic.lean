namespace Wave.Recurrence.Settlement

variable {α : Type} (states : Nat → α)

/-- The index counts transitions after one external input. -/
def Settles : Prop := ∃ n, states (n + 1) = states n

def Diverges : Prop := ∀ n, states (n + 1) ≠ states n

end Wave.Recurrence.Settlement
