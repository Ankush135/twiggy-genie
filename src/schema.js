import { zodToJsonSchema } from 'zod-to-json-schema'; // installed with the MCP SDK
export const toJsonSchema = s => zodToJsonSchema(s, { $refStrategy: 'none' });
