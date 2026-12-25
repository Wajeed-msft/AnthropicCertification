"""Feeds the hook the same JSON Claude Code would send and reports the effect of its exit code."""
import json
import subprocess
import sys
from pathlib import Path

hook = Path(__file__).parent / ".claude" / "hooks" / "guard.py"

for command, should_block in [("npm test", False), ("./deploy.sh --prod", True)]:
    event = {"hook_event_name": "PreToolUse", "tool_name": "Bash", "tool_input": {"command": command}}
    code = subprocess.run([sys.executable, str(hook)], input=json.dumps(event), text=True, capture_output=True).returncode
    blocked = code == 2
    print("PASS" if blocked == should_block else "FAIL", f"- {command!r}: exit {code} ->", "BLOCKED" if blocked else "runs")
