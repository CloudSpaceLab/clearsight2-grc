#!/usr/bin/env python3
"""Check the V2.15 Program Workspace entry point, composition and wiring."""
from pathlib import Path

base=Path(__file__).resolve().parents[1]
reference = base / "docs/design/references/clearsight-v2.15"
programs = base / "web/src/features/programs"

entry = (reference / "program-workspace.html").read_text(encoding="utf-8")
assert 'data-start="program"' in entry and "assets/premium-programs.js" in entry, "Missing V2.15 Program entry point"
prototype = (reference / "assets/app.js").read_text(encoding="utf-8")
for label in ("Assessment target", "Assessment coverage", "Requirement outcomes", "Next assessment", "Quality & monitoring policies"):
    assert label in prototype, f"Missing Program reference feature: {label}"

workspace = (programs / "ProgramWorkspace.tsx").read_text(encoding="utf-8")
for marker in ("useProgramRecord(programId)", "useOverviewData(context,record?.id",
               "<ProgramWorkspaceHeader", "<ProgramOverview", "<ProgramMonitoring",
               "<ProgramLinkedDocuments", "<ConnectedProgramWorkflows", "New assessment",
               "['Overview','Requirements','Assessment','Documents','Monitoring','Activity']"):
    assert marker in workspace, f"Missing V2.15 workspace feature: {marker}"

header = (programs / "ProgramWorkspaceHeader.tsx").read_text(encoding="utf-8")
for marker in ('aria-label="Assessment target"', 'aria-label="Program posture"',
               'label: \'Satisfied\'', 'label: \'Assessment coverage\'', 'label: \'Needs remediation\'',
               'label: \'Not current / unassessed\'', "data.postureAvailable ? programRequirementPosture",
               "value ?? (data.loading ? 'Loading…' : 'Unavailable')"):
    assert marker in header, f"Missing V2.15 posture requirement: {marker}"

overview = (programs / "OverviewPanel.tsx").read_text(encoding="utf-8")
for marker in ("Requirement outcomes", "Next assessment", "Source &amp; accountability",
               "Compliance conclusions unavailable", "Evidence review", "Compliance conclusion",
               "Record conclusion", "source?.can_record && context"):
    assert marker in overview, f"Missing V2.15 Overview behavior: {marker}"

css = (programs / "programWorkspaceV215.css").read_text(encoding="utf-8")
for marker in (".program-v215-posture", ".program-v215-overview", "@media (max-width: 1050px)", "@media (max-width: 760px)"):
    assert marker in css, f"Missing V2.15 Program layout: {marker}"

print("V2.15 Program Workspace source guard passed")
