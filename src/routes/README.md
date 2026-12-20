# API for Second Try

All screens live in `expo/app/`. Files in `api/public/` export HTTP handlers. The server and the client generator derive paths from the same filenames, so `listings.$id.ts` handles `/api/public/listings/:id`.

Declare operations with `apiHandlers` and the request and response schemas in `src/lib/api-schemas/`. Run `bun run gen:api` after changing operations. Check compatibility with installed clients before changing a schema or API version. Keep staff checks and privileged credentials on the server.
