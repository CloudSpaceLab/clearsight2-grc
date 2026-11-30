#!/usr/bin/env python3
"""Static approved Assessment source/structure guard; not a visual parity claim."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
source=(root/"docs/design/references/clearsight-2026-10/source/clearsight-designs-01-05/assessment-workspace-preview.html").read_text(encoding="utf-8")
styles=re.findall(r"<style>(.*?)</style>",source,re.S)
assert len(styles)==2, "Approved assessment stylesheet changed"
actual=(root/"web/src/features/assessments/assessment.css").read_text(encoding="utf-8")
assert styles[1].strip() in actual, "Approved Assessment CSS drift"
feature = root / "web/src/features/assessments"
markup = (feature / "AssessmentWorkspace.tsx").read_text(encoding="utf-8")
library = (feature / "FormLibrary.tsx").read_text(encoding="utf-8")
starters = (feature / "formLibraryStarters.ts").read_text(encoding="utf-8")
reference = root / "docs/design/references/clearsight-v2.15"
scripts = re.findall(r'<script src="assets/([^"]+)"', (reference / "forms.html").read_text(encoding="utf-8"))
assert scripts.index("forms.js") < scripts.index("experience.js") < scripts.index("flow-polish.js") < scripts.index("assessment-tracking.js")
active_library = (reference / "assets/experience.js").read_text(encoding="utf-8").split("const cxOriginalForms=formsView;", 1)[1].split("function cxCreate", 1)[0]
assert "if(tab&&tab!=='library')return cxOriginalForms()" in active_library
for label in ("Assessment workspace", "Forms & assessments", "New form", "Shared form library",
              "Start with a template", "Assigned assessments", "Your forms", "Technical check history", "Find a form"):
    assert label in active_library and label in library.replace("&amp;", "&"), f"Missing landing page label: {label}"
for title in ("Control assessment", "Vendor review", "Automated checks"):
    assert title in starters and title in active_library, f"Missing template card: {title}"
assert "if (view === 'Form library')" in markup and "<FormLibrary " in markup
assert "forms-metrics" not in library and 'role="tablist"' not in library, "Older catalogue layout on landing page"
for forbidden in ("11 of 18", "61%", "Ada Okafor", "MFA enforcement report", "Clear Bank Nigeria"):
    assert forbidden not in markup + library, f"Prototype data leaked to runtime: {forbidden}"
assert re.search(r"route\.screen\s*===\s*'assessment'", (root/"web/src/App.tsx").read_text(encoding="utf-8")), "Assessment route missing"
print("Assessment CSS/structure guard passed (not browser or operational parity)")
