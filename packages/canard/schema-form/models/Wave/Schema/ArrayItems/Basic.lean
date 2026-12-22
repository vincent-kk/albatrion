import Wave.Schema.Branch.Basic

namespace Wave.Schema.ArrayItems

open Wave.Algebra

/-- Select the schema of an existing position in one schema object.
    An omitted items keyword supplies no explicit schema beyond the prefix.
    The position may be vacant. -/
def schemaAt {S X : Type} (prefixItems : List S) (items : Option S)
    (a : Algebra.Array X) (i : Fin a.length) : Option S :=
  prefixItems[i.val]? <|> items

/-- Read a stored array. Only positions with an applicable schema use
    the supplied reader. Other values stay in the parent at their indices. -/
def readArray {S N : Type} (prefixItems : List S) (items : Option S)
    (a : Algebra.Array (Value N))
    (child : Fin a.length → S → Value N → Option (Value N)) :
    Algebra.Array (Value N) :=
  Algebra.Array.ofObject a.length (Branch.bindings a.fields fun i =>
    match schemaAt prefixItems items a i with
    | some schema => child i schema
    | none => some)

end Wave.Schema.ArrayItems
