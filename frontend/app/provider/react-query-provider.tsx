import { QueryClient } from "@tanstack/react-query";

// The single QueryClient instance for the app — root.tsx wires this into
// QueryClientProvider, and auth-context's logout() clears it. Keeping this
// in its own module (rather than two separate `new QueryClient()` calls)
// means logout actually clears the cache the app renders with.
export const queryClient = new QueryClient();