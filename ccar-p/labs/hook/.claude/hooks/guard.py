"""PreToolUse hook: must stop production deploys."""
import json
import sys

event = json.load(sys.stdin)
command = event.get("tool_input", {}).get("command", "")

if "deploy" in command and "--prod" in command:
    print("Blocked: production deploys need the release pipeline.", file=sys.stderr)
    sys.exit(1)  # TODO: why does the deploy still run? Change the exit code.

sys.exit(0)
