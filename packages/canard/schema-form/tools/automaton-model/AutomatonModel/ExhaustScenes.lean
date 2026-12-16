import AutomatonModel.Exhaust

namespace AutomatonModel.ExhaustScenes
open Engine Exhaust

#guard agreesOnPrice step 4
#guard agreesOnRows step 3
#guard agreesOnTuple step 2
#guard (engines.drop 1).all fun (_, run) => !agreesOnPrice run 4 || !PassingSheet.agreesOnPassing run 3

end AutomatonModel.ExhaustScenes
