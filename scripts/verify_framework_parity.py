#!/usr/bin/env python3
"""Check the V2.15 framework entry points, composition and wiring."""
from pathlib import Path

root=Path(__file__).resolve().parents[1]
reference = root / "docs/design/references/clearsight-v2.15"
frontend = root / "web/src"
frameworks = frontend / "features/frameworks"

for file, route in (("framework-library.html", "frameworks"), ("framework-adoption.html", "adopt")):
    source = (reference / file).read_text(encoding="utf-8")
    assert f'data-start="{route}"' in source and "assets/premium-programs.js" in source, f"Missing V2.15 framework entry point: {file}"

prototype = (reference / "assets/app.js").read_text(encoding="utf-8")
for label in ("Adopt this framework", "Program scope", "Review requirements", "Smart-question policies", "Included targets"):
    assert label in prototype, f"Missing framework reference feature: {label}"

app = (frontend / "App.tsx").read_text(encoding="utf-8")
assert "v1Enabled ? <V1FrameworkLibrary" in app, "Connected Frameworks route must use the V2.15 library"
library = (frameworks / "V1FrameworkLibrary.tsx").read_text(encoding="utf-8")
for marker in ("framework-library-grid", "framework-library-inspector", "Review starter template", "Review adoption",
               "<FrameworkStarterWizard", "useV1Session"):
    assert marker in library, f"Missing V2.15 library feature: {marker}"

wizard = (frameworks / "FrameworkStarterWizard.tsx").read_text(encoding="utf-8")
for marker in ("Program scope", "fw-preview", "Review requirement", "Save tailoring",
               "<StarterMonitoring", "<StarterPeople", "Independent review"):
    assert marker in wizard, f"Missing V2.15 adoption feature: {marker}"
steps = (frameworks / "FrameworkStarterSteps.tsx").read_text(encoding="utf-8")
assert "Smart-question policies" in steps and "Accountability &amp; participating teams" in steps, "Missing adoption policy or people panel"

for file, selector in (("frameworkLibraryV215.css", ".framework-library-grid"),
                       ("frameworkStarterWizard.css", ".fw-wizard .fw-adoption-dialog")):
    css = (frameworks / file).read_text(encoding="utf-8")
    assert selector in css and "@media (max-width: 767px)" in css, f"Missing V2.15 framework layout: {file}"

print("V2.15 Framework Library and Adoption source guards passed")
