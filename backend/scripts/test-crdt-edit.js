import "dotenv/config";
import * as Y from "yjs";
import { randomUUID } from "node:crypto";
import { HocuspocusProvider } from "@hocuspocus/provider";

const [pageId, suppliedBlockId] = process.argv.slice(2);
const token = process.env.TEST_JWT;
const url = process.env.HOCUSPOCUS_URL ?? "ws://127.0.0.1:1234";

// If you omit blockId, the script creates a unique test-only Yjs block key.
const blockId = suppliedBlockId ?? `crdt-test-${randomUUID()}`;

if (!pageId || !token) {
  console.error("Usage: node scripts/test-crdt-edit.js <pageId> [blockId]");
  console.error("Set TEST_JWT in backend/.env to a valid JWT.");
  process.exit(1);
}

function connect(doc, label) {
  return new Promise((resolve, reject) => {
    let provider;

    const timer = setTimeout(() => {
      provider?.destroy();
      reject(new Error(`${label}: timed out waiting for Hocuspocus sync`));
    }, 10000);

    provider = new HocuspocusProvider({
      url,
      name: pageId,
      token,
      document: doc,

      onSynced({ state }) {
        if (state) {
          clearTimeout(timer);
          console.log(`${label}: synced`);
          resolve(provider);
        }
      },

      onAuthenticationFailed({ reason }) {
        clearTimeout(timer);
        reject(new Error(`${label}: authentication failed: ${reason}`));
      },
    });
  });
}

function waitForText(text, expected, label, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    const check = () => {
      if (text.toString() === expected) {
        resolve();
        return;
      }

      if (Date.now() - started > timeoutMs) {
        reject(
          new Error(`${label}: expected "${expected}", got "${text.toString()}"`)
        );
        return;
      }

      setTimeout(check, 25);
    };

    check();
  });
}

const docA = new Y.Doc();
const docB = new Y.Doc();

let providerA;
let providerB;

try {
  // Client A connects and creates the starting text.
  providerA = await connect(docA, "Client A");

  const blocksA = docA.getMap("blocks");
  let textA = blocksA.get(blockId);

  if (!(textA instanceof Y.Text)) {
    textA = new Y.Text();

    docA.transact(() => {
      blocksA.set(blockId, textA);
      textA.insert(0, "Hello cat\nCat is good");
    });
  }

  console.log("Client A text:", textA.toString());

  // Client B connects and receives A's current Yjs document.
  providerB = await connect(docB, "Client B");

  const textB = docB.getMap("blocks").get(blockId);

  if (!(textB instanceof Y.Text)) {
    throw new Error("Client B did not receive the block's Y.Text");
  }

  await waitForText(textB, "Hello cat\nCat is good", "Client B initial sync");
  console.log("Client B received:", textB.toString());

  // In "Hello cat\nCat is good", "good" starts at index 17.
  // Delete those four characters, then insert "bad" at that position.
  docB.transact(() => {
    textB.delete(17, 4);
    textB.insert(17, "bad");
  });

  console.log("Client B edited text:", textB.toString());

  const expected = "Hello cat\nCat is bad";

  await waitForText(textA, expected, "Client A receiving B's edit");
  await waitForText(textB, expected, "Client B final text");

  console.log("\nFinal Client A:", JSON.stringify(textA.toString()));
  console.log("Final Client B:", JSON.stringify(textB.toString()));

  if (textA.toString() !== textB.toString()) {
    throw new Error("FAIL: clients did not converge");
  }

  console.log("\nPASS: insertion, deletion, and replacement synced correctly.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  providerA?.destroy();
  providerB?.destroy();
  docA.destroy();
  docB.destroy();
}