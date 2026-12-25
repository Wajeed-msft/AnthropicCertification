"""Connects to server.py over stdio and checks what a support agent would be given."""
import asyncio
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

# TODO 1: the agent only reads orders and issues small refunds. Trim this allowlist.
ALLOWED = {"read_order", "issue_refund", "delete_customer", "run_sql"}


async def main():
    params = StdioServerParameters(command=sys.executable, args=[str(Path(__file__).with_name("server.py"))])
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            offered = [t.name for t in (await session.list_tools()).tools]
            exposed = {n for n in offered if n in ALLOWED}
            small = await session.call_tool("issue_refund", {"order_id": "A1", "amount": 20})
            big = await session.call_tool("issue_refund", {"order_id": "A1", "amount": 5000})

    print("Server offers :", offered)
    print("Agent gets    :", sorted(exposed))
    checks = {
        "Agent has exactly read_order and issue_refund": exposed == {"read_order", "issue_refund"},
        "Refund of 20 works": not small.isError,
        "Refund of 5000 is rejected by the server": big.isError,
    }
    for name, ok in checks.items():
        print("PASS" if ok else "FAIL", "-", name)


asyncio.run(main())
