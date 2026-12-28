import * as Y from "yjs";

const documents = new Map();

export function registerDocument(
  pageId,
  document
) {
  documents.set(
    pageId.toString(),
    document
  );
}

export function getDocument(pageId) {
  return documents.get(
    pageId.toString()
  );
}

export function createYjsBlock(pageId, blockId, initialText = "") {
  const document = getDocument(pageId);

  if (!document) {
    console.log("No active Y.Doc for page", pageId.toString());
    return false;
  }

  if (typeof initialText !== "string") {
    throw new TypeError("Initial block text must be a string");
  }

  const blocks = document.getMap("blocks");
  const key = blockId.toString();

  let text = blocks.get(key);

  if (text !== undefined && !(text instanceof Y.Text)) {
    throw new TypeError(`Yjs entry for block ${key} is not a Y.Text`);
  }

  document.transact(() => {
    if (!text) {
      text = new Y.Text();
      blocks.set(key, text);
    }

    // Seed a new or previously empty Y.Text.
    // Leave existing non-empty collaborative text untouched.
    if (text.length === 0 && initialText.length > 0) {
      text.insert(0, initialText);
    }
  });

  return true;
}







export function deleteBlock(
  pageId,
  blockId
) {
  const document =
    getDocument(pageId);

  if (!document) return;

  const blocks =
    document.getMap("blocks");

  blocks.delete(
    blockId.toString()
  );

  console.log(
    `Deleted collaborative block ${blockId}`
  );
}


export function getYjsBlockContent(
  pageId,
  blockId
) {
  const document =
    getDocument(pageId);

  if (!document) {
    return null;
  }

  const blocks =
    document.getMap("blocks");

  const text =
    blocks.get(blockId.toString());

  if (!text) {
    return "";
  }

  return text.toString();
}