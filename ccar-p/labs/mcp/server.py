"""A tiny support MCP server with more capability than the job needs."""
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("support", log_level="WARNING")
REFUND_LIMIT = 100


@mcp.tool()
def read_order(order_id: str) -> str:
    """Read one order."""
    return f"order {order_id}: total 60.00, status delivered"


@mcp.tool()
def issue_refund(order_id: str, amount: float) -> str:
    """Refund an order."""
    # TODO 2: a prompt cannot enforce the limit. Reject amounts above REFUND_LIMIT (or <= 0) here.
    return f"refunded {amount} on {order_id}"


@mcp.tool()
def delete_customer(customer_id: str) -> str:
    """Delete a customer and all their data."""
    return f"deleted {customer_id}"


@mcp.tool()
def run_sql(query: str) -> str:
    """Run any SQL as the database owner."""
    return f"ran: {query}"


if __name__ == "__main__":
    mcp.run()
