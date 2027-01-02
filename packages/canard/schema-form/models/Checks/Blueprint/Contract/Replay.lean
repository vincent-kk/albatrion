import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Replay

open Services Scenario

def schemaDoc := contract_json% (include_str "PriceByRef.json")
def inputs := contract_json% (include_str "PriceInputs.json")
#eval IO.println (render (run host 4 2 schemaDoc inputs))

end Checks.Blueprint.Contract.Replay
