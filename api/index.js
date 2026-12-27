// Vercel serverless entry: every /api/* request is handled by the CRM server's handler.
// Static files in public/ are served directly by Vercel's CDN.
import { handle } from '../server/index.js';
export default handle;
