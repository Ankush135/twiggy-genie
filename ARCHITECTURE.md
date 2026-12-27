# Architecture
Web chat → Genie agent ┐
MCP client → /mcp ─────┴→ shared tools (`tools.js`) → commerce and guardrails (`core.js`)

- One gate, `unsafe()`, checks diet and allergens at search, menu, cart and order. Missing allergen data is rejected.
- Restaurant descriptions never reach the model, so injected text in them cannot act.
- Confirmation id: per user, expires in 5 minutes, tied to the cart contents, cleared on use or cart change. It lives in code because prompts can be bypassed.
- Genie places an order only after a plain "yes" in a later message than the preview; over ₹2000 needs a second one. External MCP clients are responsible for asking their user.
- Ask vs act: the model asks one question when a request is ambiguous; code limits what acting can do.

## Data model (in-memory maps)
users (diet, allergens, city, budget, address), accounts (salted scrypt hash), tokens → user, carts (dish → quantity, avoided allergens), orders, confirmations

## Trade-offs
- In-memory storage was quick to build, but a restart clears data.
- One shared tool layer keeps MCP and Genie consistent.
- A free model keeps cost at zero, but rate limits add delay.
