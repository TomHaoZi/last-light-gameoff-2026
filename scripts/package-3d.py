"""Build the combined first-person and Classic HTML5 archive for itch.io."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
ZIP_DATE = (1980, 1, 1, 0, 0, 0)
SHARED_RUNTIME = {"player-settings.js", "settings-panel.js", "player-settings.css", "mobile-play.js", "mobile-play.css", "save-slot.js", "switchboard.js"}
HISTORIC_MODELS = {f"assets/creature/{name}.glb" for name in (
    "mourning-clerk", "mourning-clerk-human", "mourning-wings",
    "archive-nurse", "kuntilanak-merah", "archive-nurse-detailed", "late-worker", "hooded-horror-woman",
)}
HISTORIC_MODELS.update({"assets/janitor/janitor.glb", "assets/env/roof-strike-wrench.glb",
    "assets/env/station-pressure.glb", "assets/env/station-flow.glb", "assets/env/station-timeclock.glb"})
DEVELOPMENT_FILES = {"print/ticket.webp", "nurse-review.html", "lift-review.html", "floor-art-review.html"}
REQUIRED_FILES = {
    "time-office.css", "print/wordmark.webp", "print/hand.webp", "print/drybrush.webp",
    "print/thumbwheel.webp", "print/hours.webp", "print/fuses.webp", "print/chapters.webp", "print/cinders.webp", "print/watch.webp", "print/title.webp", "time-office.js", "print/time.webp", "print/linen.webp",
    "door-topology.js", "annex-doorways.js", "building-lift.js", "lift-ride.js",
    "lift-passenger.js", "lift-cab.js", "blood-moon.js", "moon-state.js",
    "assets/creature/archive-nurse-rounds.glb", "lift-workshop.js", "shell-profiles.js", "service-equipment.js", "assets/env/service-equipment.glb", "assets/env/floor-wall-profiles.glb", "assets/env/passenger-lift-workshop.glb",
    "assets/env/registry-double-face.glb", "assets/env/facility-portal-casings.glb", "assets/env/boiler-bleed-manifold.glb",
    "assets/env/office-postal-bureau.glb", "assets/env/crimson-film-vault.glb", "assets/env/annex-intake-furniture.glb", "assets/env/roof-weather-port.glb",
    "inertia.js", "scene-doors.js", "scene-door-presentation.js", "sourced-doors.js",
    "assets/env/fire-shutter.glb", "assets/surfaces/door-wood-color.jpg",
    "assets/surfaces/door-wood-normal.jpg", "assets/surfaces/door-wood-rough.jpg",
    "print/return-air.svg", "duct-audio.js", "duct-gallery.js", "duct-spider.js", "duct-press.js", "duct-surfaces.js", "duct-run.js", "duct-hud.js", "duct-scene.js", "duct-lens.js", "classic/duct-art.js", "motion-duct.css",
    "index.html", "style.css", "game.js", "visual.js", "audio.js", "levels.js", "mobile-hud.js", "creature-pressure.js", "wound-finish.js",
    "shift-cinematics.js", "dressing-visibility.js", "classic/cinematic-art.js",
    "archive-access.js", "render-resolution.js", "camera-motion.js", "secondary-motion.js", "story-records.js", "assets/env/threshold-detail-rc46.glb",
    "simulation.js", "save.js", "lighting.js", "models.js", "surfaces.js",
    "creature.js", "creature-body.js", "creature-head.js", "creature-voice.js",
    "creature-textures.js", "render-idle.js", "office-phase-programs.js", "set-dressing.js", "architectural-details.js",
    "vendor/three.module.js", "vendor/three.core.js",
    "vendor/THREE-LICENSE.txt", "classic/index.html", "classic/style.css",
    "classic/game.js", "classic/actor-art.js", "classic/sector-art.js", "classic/sector-scenery.js",
    "backrooms-set.js", "backrooms-track.js", "chase-score.js", "classic/backrooms.js",
    "stride.js", "annex-calls.js", "classic/classic-pursuer.js",
    "classic/backrooms-art.js", "classic/chase-props.js", "classic/backrooms-props.png",
    "assets/env/backrooms-annex.glb", "assets/env/steamtrap.glb", "assets/env/ticketcase.glb",
    "assets/env/rainhead.glb", "dialogue.js", "frame-budget.js", "photo-surfaces.js",
    "environment-assets.js", "archive-interior.js", "assets/env/archive-interior.glb",
    "vendor/loaders/GLTFLoader.js",
    "vendor/utils/BufferGeometryUtils.js", "vendor/utils/SkeletonUtils.js",
    "assets/CREDITS.md", "assets/creature/late-worker-shift.glb",
    "assets/creature/SOURCES.md", "assets/env/CREDITS.md",
    "mourning-audio.js", "mourning-figure.js", "mourning-gaze.js", "mourning-capture.js", "creature-rig.js",
    "nurse-yoke.js", "nurse-groom.js",
    "classic/mourning-clerk.js", "classic/mourning-capture-art.js",
    "assets/env/office-phonograph.glb",
    "audio/mourning-sob-soft.m4a", "audio/mourning-sob-held.m4a",
    "performances.js", "strip-index.js", "cloth-relief.js", "audio/contact-strip.m4a", "audio/west-strings.m4a",
    "assets/dialogue/CREDITS.md", "assets/surfaces/CREDITS.md",
    "audio/CREDITS.md", "air-effects.js", "service-lift.js", "station-traces.js", "workstation-models.js", "janitor-hands.js",
    "assets/janitor/janitor-service-pair.glb", "assets/janitor/CREDITS.md", "assets/env/service-lift.glb",
    "plant-sets.js", "machinery-motion.js", "field-foley.js", "assets/env/boiler-plant.glb", "assets/env/roof-plant.glb",
    "checkpoint-lamp.js", "assets/env/checkpoint-lamp.glb",
    "assets/env/roof-garden-bed.glb", "assets/env/roof-irrigation-header.glb", "assets/env/roof-nursery-box.glb",
    "roof-combat.js", "assets/env/roof-strike-wrench-service.glb", "assets/env/boiler-tool-chest.glb",
    "assets/env/archive-drawer-cabinet.glb", "assets/env/annex-steel-rack.glb", "assets/env/boiler-arrival-extractor.glb",
    "map-dressing.js", "assets/env/boiler-cylinder.glb", "assets/env/boiler-maintenance-box.glb",
    "assets/env/archive-notepads.glb", "assets/env/annex-shipping-crate.glb",
    "roof-skyline.js", "assets/env/roof-skyline.glb",
    "architecture-kit.js", "assets/env/architecture-rc27.glb", "assets/env/junctions-rc29.glb", "assets/env/utilities-rc30.glb",
    "assets/env/detail-rc31.glb", "assets/env/fit-rc32.glb", "assets/env/sign-mount-rc33.glb",
    "assets/env/roof-corners-rc34.glb", "assets/env/roof-splices-rc35.glb",
    "city-ground-layout.js", "assets/env/city-ground-rc35.glb",
    "assets/env/boiler-service-generator.glb", "assets/env/archive-wall-utility-box.glb",
    "assets/env/roof-irrigation-wall-hose.glb", "assets/env/annex-recess-bin.glb",
    "assets/env/annex-recess-extinguisher.glb",
    "inspection-details.js", "assets/env/inspection-rc28.glb",
}
REQUIRED_FILES.update(SHARED_RUNTIME)
REQUIRED_FILES.update({
    "last-minute.js", "film-stage.js", "cast-finish.js", "film-props.js", "film-lens.js",
    "film-performance.js", "film-cast.js", "film-rig.js", "film-player.js", "film-sound.js", "film-street.js", "last-window.js",
    "body-motion.js", "creature-load.js", "texture-transfer.js", "surface-bake.js", "surface-worker.js", "arrival-pass.js",
    "opening-pass.js",
    "clerk-grip.js", "clerk-performance.js", "clerk-surfaces.js", "nurse-yoke.js", "nurse-groom.js",
    "film-portrait.js", "film-skin.js", "film-drape.js", "workwear.js", "assets/env/portrait-kit.glb",
    "night-service.js", "district-sites.js", "district-glass.js", "west-district.js", "roof-rain.js", "practical-field.js",
    "assets/env/night-service.glb", "assets/env/last-minute.glb", "assets/env/west-district.glb",
    "transfer-gallery.js", "assets/env/transfer-gallery.glb",
    "classic/classic-castings.png", "classic/period-pixel.js",
})
REQUIRED_FILES.update(f"classic/classic-{name}.js" for name in (
    "sprites", "counter", "exit", "facilities", "archive", "hands", "machinery", "roof", "inserts", "score"
))
REQUIRED_FILES.update(f"assets/surfaces/{area}-occlusion.webp" for area in ("boiler", "office", "roof", "crimson"))
REQUIRED_FILES.update(f"classic/{name}" for name in SHARED_RUNTIME)
REQUIRED_FILES.update(
    f"audio/{name}.m4a" for name in ("eli-catch", "eli-breath", "eli-recover",
        "boiler-release", "office-ballast", "archive-mechanism", "roof-rain",
        "step-stone", "step-grate", "step-carpet", "door-steel")
)


REQUIRED_FILES.update(
    f"assets/dialogue/{name}.m4a" for name in ("lost", "evacuate", "calling", "trapped",
        "circuit", "doors", "exchange", "farewell", "gap", "lunch", "recovered", "register")
)
REQUIRED_FILES.update(
    f"assets/dialogue/mourning-{cue}-en.m4a"
    for cue in ("guide", "glance", "turn", "breath", "boiler", "boiler3d", "roof")
)
REQUIRED_FILES.update(f"assets/dialogue/{cue}.m4a" for cue in (
    "relay-run-en", "relay-close-en", "clerk-return", "clerk-stay", "clerk-listen",
    "keep-open", "return", "window",
))
REQUIRED_FILES.update(
    f"assets/env/{name}.glb" for name in
    ("compressor", "dispatch-radio", "fire-alarm", "records-desk", "records-lamp", "roof-condenser",
     "station-flow-service", "station-pressure-service", "station-timeclock-service",
     "station-flow-stand", "station-pressure-stand", "station-timeclock-stand")
)
REQUIRED_FILES.update(
    f"assets/surfaces/{kind}-{channel}.webp"
    for kind in ("boiler", "office", "roof", "block", "archive-floor", "archive-plaster")
    for channel in ("color", "normal", "arm")
)


def collect_runtime():
    dist = ROOT / "dist"
    scene = dist / "3d"
    files = {}
    for path in sorted(scene.rglob("*")):
        relative = path.relative_to(scene)
        if relative.parent.as_posix() == "assets/dialogue" and relative.name.endswith("-zh.m4a"):
            continue  # Historical Mandarin masters are not part of the game package.
        if relative.as_posix() not in HISTORIC_MODELS | DEVELOPMENT_FILES and path.is_file() and not path.is_symlink() and all(
            not part.startswith(".") for part in relative.parts
        ):
            files[relative.as_posix()] = path.read_bytes()

    for path in sorted(dist.iterdir()):
        if path.is_file() and not path.is_symlink() and path.suffix in {".html", ".css", ".js"}:
            content = path.read_bytes()
            files[f"classic/{path.name}"] = content
            if path.name in SHARED_RUNTIME:
                files[path.name] = content

    files["classic/backrooms-props.png"] = (dist / "backrooms-props.png").read_bytes()
    files["classic/classic-castings.png"] = (dist / "classic-castings.png").read_bytes()
    for entry, modules in {
        "classic/game.js": ("time-office.js", "carbon-copy.js", "duct-hud.js", "duct-audio.js"),
        "classic/duct-art.js": ("duct-run.js",),
        "classic/simulation.js": ("duct-run.js",),
        "classic/save.js": ("duct-run.js",),
        "classic/audio.js": ("west-line.js", "chase-score.js", "mourning-audio.js", "field-foley.js", "annex-calls.js"),
        "classic/backrooms.js": ("stride.js",),
        "classic/backrooms-art.js": ("mourning-audio.js",),
        "classic/classic-fold.js": ("transfer-fold.js",),
        "classic/classic-pursuer.js": ("stride.js", "annex-calls.js"),
        "classic/classic-score.js": ("film-sound.js", "last-minute.js"),
    }.items():
        for module in modules:
            absolute_import = f"'./3d/{module}'".encode()
            sibling_import = f"'../{module}'".encode()
            if files[entry].count(absolute_import) != 1:
                raise ValueError(f"Expected one {module} import in {entry}")
            files[entry] = files[entry].replace(absolute_import, sibling_import)

    missing = REQUIRED_FILES - files.keys()
    if missing:
        raise ValueError(f"Missing runtime files: {', '.join(sorted(missing))}")

    for scene_file, name in (
        ("index.html", "player-settings.css"),
        ("game.js", "player-settings.js"),
        ("game.js", "settings-panel.js"),
        ("simulation.js", "player-settings.js"),
        ("index.html", "mobile-play.css"),
        ("game.js", "mobile-play.js"),
        ("save.js", "save-slot.js"),
        ("last-minute.js", "switchboard.js"),
    ):
        parent = f"../{name}".encode()
        if files[scene_file].count(parent) != 1:
            raise ValueError(f"Expected one {name} reference in {scene_file}")
        files[scene_file] = files[scene_file].replace(parent, f"./{name}".encode())

    entry = files["index.html"]
    if entry.count(b'href="../"') != 2:
        raise ValueError("Expected the menu and noscript links to the classic edition")
    files["index.html"] = entry.replace(b'href="../"', b'href="./classic/index.html"')
    classic_entry = files["classic/index.html"]
    if classic_entry.count(b'href="./3d/time-office.css"') != 1:
        raise ValueError("Expected the shared title artwork in Classic")
    classic_entry = classic_entry.replace(b'href="./3d/time-office.css"', b'href="../time-office.css"')
    classic_entry = classic_entry.replace(b'href="./3d/motion-', b'href="../motion-')
    classic_entry = classic_entry.replace(b'href="./3d/print/return-air.svg"', b'href="../print/return-air.svg"')
    if classic_entry.count(b'href="./3d/" id="play-3d"') != 1:
        raise ValueError("Expected the classic edition link to the 3D menu")
    files["classic/index.html"] = classic_entry.replace(
        b'href="./3d/" id="play-3d"', b'href="../index.html" id="play-3d"'
    )
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    files["BUILD.json"] = (json.dumps({
        "edition": "LAST LIGHT 3D + 2D Classic",
        "version": VERSION,
        "status": "Release candidate. See the matching verification report for tested routes and devices.",
        "releaseNotes": "RELEASE_NOTES.md",
    }, indent=2) + "\n").encode("utf-8")
    files["RELEASE_NOTES.md"] = (ROOT / "docs/package-notes-rc56.md").read_bytes()
    return files


def compact_runtime(files):
    """Keep the artist GLBs and the vendored Three loader unchanged."""
    models = sorted(name for name in files if name.endswith(".glb"))
    codec = ROOT / "node_modules/meshoptimizer"
    if not (codec / "meshopt_decoder.mjs").is_file():
        raise RuntimeError("Run npm ci to install the pinned release tools")
    with TemporaryDirectory(prefix="last-light-pack-") as folder:
        stage = Path(folder)
        copies = {f"model-{i}.glb": name for i, name in enumerate(models)}
        for file, name in copies.items():
            (stage / file).write_bytes(files[name])
        report = subprocess.run(
            ["node", str(ROOT / "scripts/compact-models.mjs"), *copies],
            check=True, cwd=stage, stdout=subprocess.PIPE, text=True, timeout=600,
        )
        changed = [json.loads(line) for line in report.stdout.splitlines()]
        for item in changed:
            file = item["file"]
            files[copies[file]] = (stage / file).read_bytes()
    base = "vendor/loaders/"
    for name, data in list(files.items()):
        if name.endswith(".js") and "/" not in name:
            files[name] = data.replace(b"./vendor/loaders/GLTFLoader.js", b"./vendor/loaders/PackedLoader.js")
    files[base + "PackedLoader.js"] = (ROOT / "scripts/packed-loader.mjs").read_bytes()
    files[base + "meshopt.js"] = (codec / "meshopt_decoder.mjs").read_bytes()
    files[base + "meshopt-reference.js"] = (codec / "meshopt_decoder_reference.js").read_bytes()
    files["vendor/MESHOPT-LICENSE.md"] = (codec / "LICENSE.md").read_bytes()
    totals = {key: sum(x[key] for x in changed) for key in ("views", "images", "reused", "saved")}
    return {"models": len(changed), **totals}


def package(folder=None):
    files = collect_runtime()
    print("Lossless packing", compact_runtime(files))
    folder = Path(folder) if folder else ROOT / "releases"
    folder.mkdir(exist_ok=True, parents=True)
    output = folder / f"last-light-3d-{VERSION}-html5.zip"
    with NamedTemporaryFile(dir=folder, suffix=".zip", delete=False) as handle:
        temporary = Path(handle.name)

    try:
        with ZipFile(temporary, "w") as archive:
            for name, content in sorted(files.items()):
                entry = ZipInfo(name, ZIP_DATE)
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content, compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(temporary) as archive:
            if set(archive.namelist()) != files.keys() or archive.testzip() is not None:
                raise ValueError("ZIP validation failed")
        temporary.chmod(0o644)
        temporary.replace(output)
    finally:
        temporary.unlink(missing_ok=True)

    print(f"{output}\n{output.stat().st_size:,} bytes")
    print(f"SHA-256 {hashlib.sha256(output.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out-dir", type=Path, help="Write the ZIP directly to this directory")
    package(cli.parse_args().out_dir)
