import express from "express"

const router = express.Router()


import { getBlockContent, getPageBlocks, createBlock, deleteBlock, checkBlockService, deleteComment, createComment, getComments, updateComment, mentionUser }
    from "../controller/block.controller.js"

import authMiddleware from "../middleware/auth.js";


router.get("/health", checkBlockService)
router.get("/blocks/:blockId/content", authMiddleware, getBlockContent);
router.get("/pages/:pageId/blocks", authMiddleware, getPageBlocks);
router.post("/pages/:pageId/blocks", authMiddleware, createBlock);
router.delete("/blocks/:blockId", authMiddleware, deleteBlock);
router.post("/blocks/:blockId/comments", authMiddleware, createComment);
router.get("/blocks/:blockId/comments", authMiddleware, getComments);
router.delete("/comments/:commentId", authMiddleware, deleteComment);
router.patch("/comments/:commentId", authMiddleware, updateComment);
router.post("/blocks/:blockId/mentions", authMiddleware, mentionUser);


export default router

