# Sourced by the portable zsh runners. The package owns the runtime and dependencies.
STEP_TOOL_ROOT=${0:A:h}
STEP_PACKAGE_ROOT=${STEP_TOOL_ROOT:h:h}
STEP_REPO_ROOT=${STEP_PACKAGE_ROOT:h:h:h}
if [[ -n ${STEP_ENGINE_BASELINES:-} ]]; then
  export STEP_ENGINE_BASELINES=${STEP_ENGINE_BASELINES:A}
fi
export TSX_DISABLE_CACHE=1 NODE_DISABLE_COMPILE_CACHE=1
export TSX_TSCONFIG_PATH="$STEP_PACKAGE_ROOT/tsconfig.json"

step_baseline() {
  node "$STEP_TOOL_ROOT/paths.mjs" --baseline "$1"
}
