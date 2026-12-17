// Documented official MCP server endpoints, keyed by registrar_id. The URL is
// the JSON-RPC / streamable-HTTP endpoint (not the human docs page). Only
// registrars whose dataset record has mcp_interface: true need an entry.
export const MCP_ENDPOINTS = {
  // Docs: developer.godaddy.com/mcp. Anonymous tools for search; customer
  // OAuth for cart and checkout.
  godaddy: "https://mcp.godaddy.com",
  // Docs: porkbun.com/mcp. MCP Registry: com.porkbun/mcp.
  porkbun: "https://mcp.porkbun.com/mcp",
  // Docs: dynadot.com/domain/mcp. MCP Registry: com.dynadot/mcp.
  dynadot: "https://mcp.dynadot.com/mcp",
  // Docs: namecheap.com knowledge base article 10824.
  namecheap: "https://mcp.namecheap.com/mcp",
  // Docs: developers.cloudflare.com/agents/model-context-protocol/. The
  // general Cloudflare API server, which reaches the Registrar API.
  "cloudflare-registrar": "https://mcp.cloudflare.com/mcp",
  // Docs: spaceship.com/knowledgebase/spaceship-mcp. MCP Registry:
  // com.spaceship.mcp/spaceship.
  spaceship: "https://mcp.spaceship.com/mcp",
};
