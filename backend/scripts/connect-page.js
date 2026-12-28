import "dotenv/config";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";

const pageId = process.argv[2];
const token = process.env.TEST_JWT;
const url = process.env.HOCUSPOCUS_URL ?? "ws://127.0.0.1:1234";

if (!pageId || !token) {
  console.error("Usage: node scripts/connect-page.js <pageId>");
  console.error("Set TEST_JWT in your .env first.");
  process.exit(1);
}

const doc = new Y.Doc();

const provider = new HocuspocusProvider({
  url,
  name: pageId, // Hocuspocus receives this as documentName
  token,
  document: doc,

  onSynced({ state }) {
    console.log("Synced with Hocuspocus:", state);
    console.log("Y.Doc is active for page:", pageId);
    console.log("Yjs block keys:", [...doc.getMap("blocks").keys()]);

    // Keep the connection alive so the server-side document stays active.
  },

  onAuthenticationFailed({ reason }) {
    console.error("Hocuspocus authentication failed:", reason);
    provider.destroy();
    process.exit(1);
  },
});

// Ctrl+C closes the provider connection.
process.on("SIGINT", () => {
  provider.destroy();
  doc.destroy();
  process.exit(0);
});