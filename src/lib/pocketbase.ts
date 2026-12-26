import PocketBase from 'pocketbase';

// The PocketBase URL is required — there is no localhost fallback.
const pocketbaseUrl = import.meta.env.VITE_POCKETBASE_URL;
if (!pocketbaseUrl) {
  throw new Error('VITE_POCKETBASE_URL is required. Set it in your .env file (see .env.example).');
}

export const pb = new PocketBase(pocketbaseUrl);
// PocketBase aborts concurrent requests with the same method+path (ignoring query).
// TanStack Query and recurring generation issue overlapping reads, so disable it.
pb.autoCancellation(false);