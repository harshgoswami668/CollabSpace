
import "dotenv/config";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";

const [pageId, blockId] = process.argv.slice(2);
const token = process.env.TEST_JWT;
const url = process.env.HOCUSPOCUS_URL ?? "ws://127.0.0.1:1234";

if (!pageId || !blockId || !token) {
  console.error(
    "Usage: node scripts/test-crdt-merge.js <existing-page-id> <existing-block-id>"
  );
  console.error("Set TEST_JWT in backend/.env to a valid JWT.");
  process.exit(1);
}

const paragraphA =
  "\n\nTeam members can create pages, add structured blocks, and discuss specific pieces of content with comments and mentions. These tools help keep decisions connected to the work they describe.";

const paragraphB =
  "\n\nThe collaboration service uses Yjs documents to represent live page content. Hocuspocus synchronizes document updates between connected clients and stores the document state for later sessions.";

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

function waitUntil(condition, description, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    const check = () => {
      if (condition()) {
        resolve();
      } else if (Date.now() - started > timeoutMs) {
        reject(new Error(`Timed out waiting for ${description}`));
      } else {
        setTimeout(check, 25);
      }
    };

    check();
  });
}

const docA = new Y.Doc();
const docB = new Y.Doc();

let providerA;
let providerB;

try {
  providerA = await connect(docA, "Client A");

  const blocksA = docA.getMap("blocks");
  const textA = blocksA.get(blockId);

  if (!(textA instanceof Y.Text)) {
    throw new Error(
      `Block ${blockId} has no Y.Text in the synced Yjs document.`
    );
  }

  const startingText = textA.toString();

  if (!startingText.trim()) {
    throw new Error(
      `Block ${blockId} is empty in Yjs. Use a block with existing Yjs text.`
    );
  }

  providerB = await connect(docB, "Client B");

  const textB = docB.getMap("blocks").get(blockId);

  if (!(textB instanceof Y.Text)) {
    throw new Error(`Client B did not receive Y.Text for block ${blockId}.`);
  }

  await waitUntil(
    () => textB.toString() === startingText,
    "Client B to receive the block's existing text"
  );

  console.log("\nBoth clients start with:\n");
  console.log(startingText);

  // Disconnect providers, but keep both clients' separate Y.Docs.
  providerA.destroy();
  providerB.destroy();
  providerA = undefined;
  providerB = undefined;

  // Both clients append different paragraphs at the same end position.
  textA.insert(textA.length, paragraphA);
  textB.insert(textB.length, paragraphB);

  console.log("\nClient A added paragraph A while offline.");
  console.log("Client B added paragraph B while offline.");

  // Reconnect and let Hocuspocus merge their independent Yjs updates.
  providerA = await connect(docA, "Client A reconnect");
  providerB = await connect(docB, "Client B reconnect");

  await waitUntil(
    () =>
      textA.toString() === textB.toString() &&
      textA.toString().includes(paragraphA) &&
      textA.toString().includes(paragraphB),
    "both clients to converge with both paragraphs"
  );

  console.log("\nFinal Client A:\n");
  console.log(textA.toString());

  console.log("\nFinal Client B:\n");
  console.log(textB.toString());

  console.log("\nPASS: both paragraphs survived and both clients converged.");
  console.log("Check the Hocuspocus logs for document saves.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  providerA?.destroy();
  providerB?.destroy();
  docA.destroy();
  docB.destroy();
}