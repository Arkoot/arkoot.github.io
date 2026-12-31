// Cloudflare Pages Function: https://<site>/mcp
import { serve } from '../mcp/server.js';
export const onRequest = ({ request }) => serve(request);
