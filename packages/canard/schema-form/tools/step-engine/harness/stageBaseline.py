"""Stage a legacy engine with its product imports pointing at this package."""

from pathlib import Path
import re
import shutil
import sys

baseline = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2]).resolve()
tool = Path(__file__).resolve().parents[1]
package = tool.parents[1]

if not baseline.joinpath("harness/hook-direct.mjs").is_file():
    sys.exit("The baseline must contain harness/hook-direct.mjs.")
if output.exists() or not output.is_relative_to(tool / "out"):
    sys.exit("Use a fresh baseline staging path inside out/.")

for_vite = sys.argv[3:] == ["--vite"]
engine = ("settle", "behaviors", "blueprint", "record", "types", "utils")
support = ("harness", "core-m1/p5", "core-m1/p6") if for_vite else (
    "core-m1/p5/replaced", "core-m1/p5/rs-files",
)
for name in (*engine, *support):
    source = baseline / name
    if source.is_dir():
        shutil.copytree(source, output / name, ignore=shutil.ignore_patterns(
            "out", "out[0-9]*", "out-*", "scratch*", "node_modules", "*.bak", "*.node",
        ))

if for_vite:
    (output / "core-m1/propagation").symlink_to("../settle/propagation", target_is_directory=True)
else:
    for name in ("harness/hook-direct.mjs", "harness/rs-replacements.mjs"):
        source = baseline / name
        if source.is_file():
            dest = output / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest)

# Historical copies saved the package location in quoted import specifiers.
# Retarget both the direct imports and the resolver's original-importer map.
package_path = re.compile(r"""(?<=["'])/[^"']+/packages/canard/schema-form(?=/|["'])""")
archive_prefix = re.compile(
    r"""(?<=["'])/[^"'\n]+/(?:gates-br9|gates-g0|mount-merge|"""
    + re.escape(baseline.name) + r""")(?=/|["'])"""
)
verify_prefix = re.compile(r"""(?<=["'])/[^"'\n]+/albatrion-worktrees/verify(?=["'])""")
for path in output.rglob("*"):
    if path.suffix not in {".mjs", ".mts", ".ts", ".tsx"}:
        continue
    original = path.read_text()
    updated = package_path.sub(lambda _: str(package), original)
    updated = archive_prefix.sub(lambda _: str(output), updated)
    updated = verify_prefix.sub(lambda _: str(package.parents[2]), updated)
    updated = updated.replace(str(output / "core-m1/propagation"), str(output / "processes/settle/processes/propagation"))
    updated = updated.replace(f"/step-engine/{baseline.name}/settle/", str(output / "settle") + "/")
    if updated != original:
        path.write_text(updated)
