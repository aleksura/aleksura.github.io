// Explicit root route alongside the catch-all; never serve the mirror admin
// as an authenticated editor when Pages Functions is configured.
export { onRequest } from "./[[path]].js";
