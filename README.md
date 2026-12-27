# Twiggy Genie
1. Dataset is in `data/`. Copy `.env.example` to `.env` and fill it in.
2. `npm install`, then `npm run dev` (app) or `npm run eval`.
3. Test token: `curl -X POST localhost:3000/api/eval/token -H 'content-type: application/json' -d '{"diet":"veg","allergens":["peanut"],"budget":500}'`
4. MCP: `npx @modelcontextprotocol/inspector`, Streamable HTTP, `http://localhost:3000/mcp`, bearer token.

## Known gaps
In-memory storage (restart clears accounts and orders); travel time is straight-line distance at 3 min/km; `open_hours` is not enforced, only `is_open`; refusal and injection tasks need a manual check of replies; no live tracking push or automated tests.


## Eval results (25 sample intents, openai/gpt-oss-120b on Groq free tier)
- Task success: 48%
- Constraint violations: 0
- Errored tasks: 0
- Average tool calls: 1.44
- Average latency: 19.3 s (includes rate-limit waits)
- Average tokens per task: 1784
- Cost: $0 spent (free tier)

Scoring is automatic and approximate: refusal and injection tasks pass on any violation-free reply.

## Test login
demo@twiggy.test / demo12345

## Feature status
- Auth and profile: done (no profile editing)
- Commerce API: done, in-memory
- MCP server: done, endpoint /mcp
- Genie agent: working, tool-call trace shown
- Guardrails: in code
- Evals: done (48% success)
- Not done: database, live tracking, automated tests, bonus features

## AI usage log
The code and docs were generated with Claude (Anthropic). I set up the project, applied fixes, tested the order flow, ran the eval and deployed it.


Note: this uses Groq's free tier, which has daily request limits. If chat fails, the limit may be used up. The MCP tools work without the model.