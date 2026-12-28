import blockModel from "../model/block.js";
import pageModel from "../model/page.js";

import commentModel from "../model/comment.js";
import { createNotification } from "../services/notificationService.js";


import {
  cacheKeys,
  getCachedJson,
  setCachedJson,
  deleteCachedKey,
} from "../services/cacheService.js";

import {
  createYjsBlock,
  deleteBlock as deleteYjsBlock,
  getYjsBlockContent,
} from "../realtime/documentManager.js";




export const checkBlockService = (req, res) => {
    res.status(200).json({
        message: "Block service is running"
    });
};


export const getBlockContent = async (req, res) => {
    try {
        const { blockId } = req.params;

        const block = await blockModel.findById(blockId);

        if (!block) {
            return res.status(404).json({
                success: false,
                message: "Block not found"
            });
        }

        const content = getYjsBlockContent(
            block.pageId,
            block._id
        );

        if (content === null) {
            return res.status(404).json({
                success: false,
                message: "Page is not currently active"
            });
        }

        return res.status(200).json({
            success: true,
            content
        });

    } catch (error) {
        console.error(
            "Failed to fetch block content:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};




// export const getPageBlocks = async (req, res) => {
//     try {
//         const { pageId } = req.params;

//         const blocks = await blockModel
//             .find({ pageId })
//             .sort({ createdAt: 1 });

//         const blocksWithContent = blocks.map(block => ({
//             ...block.toObject(),

//             content: getYjsBlockContent(
//                 block.pageId,
//                 block._id
//             )
//         }));

//         return res.status(200).json({
//             success: true,
//             blocks: blocksWithContent
//         });

//     } catch (error) {
//         console.error(
//             "Failed to fetch page blocks:",
//             error.message
//         );

//         return res.status(500).json({
//             success: false,
//             message: "Internal server error"
//         });
//     }
// };

export const getPageBlocks = async (req, res) => {
  try {
    const { pageId } = req.params;
    const key = cacheKeys.pageBlocks(pageId);

    let blocks = await getCachedJson(key);

    if (blocks === null) {
      blocks = await blockModel
        .find({ pageId })
        .select("_id pageId type parentBlockId createdBy createdAt updatedAt")
        .sort({ createdAt: 1 })
        .lean();

      await setCachedJson(key, blocks);
    }

    const blocksWithContent = blocks.map(block => ({
      ...block,
      content: getYjsBlockContent(pageId, block._id),
    }));

    return res.status(200).json({
      success: true,
      blocks: blocksWithContent,
    });
  } catch (error) {
    console.error("Failed to fetch page blocks:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// export const createBlock = async (req, res) => {
//     try {
//         const { pageId } = req.params;
//         const {
//             type,
//             content,
//             parentBlockId
//         } = req.body;

//         const page = await pageModel.findById(pageId);

//         if (!page) {
//             return res.status(404).json({
//                 success: false,
//                 message: "Page not found"
//             });
//         }

//         const block = await blockModel.create({
//             pageId,
//             type,
//             content,
//             parentBlockId: parentBlockId || null,
//             createdBy: req.user.userId
//         });

//         console.log(`calling Yjs create block ${block._id}`)

//         const initialText =
//             typeof content === "string" ? content : content?.text ?? "";

//         console.log(`Initial text: ${initialText}`);


//         createYjsBlock(pageId, block._id, initialText);

//         return res.status(201).json({
//             success: true,
//             block
//         });

//     } catch (error) {
//         console.error("createBlock failed:", error.stack || error);

//         return res.status(500).json({
//             success: false,
//             message: error.message
//         });
//     }
// };





// export const deleteBlock = async (req, res) => {
//     try {
//         const block = await blockModel.findByIdAndDelete(
//             req.params.blockId
//         );

//         if (!block) {
//             return res.status(404).json({
//                 success: false,
//                 message: "Block not found"
//             });
//         }

//         return res.status(200).json({
//             success: true,
//             message: "Block deleted successfully"
//         });

//     } catch (error) {
//         return res.status(500).json({
//             success: false,
//             message: error.message
//         });
//     }
// };




export const deleteBlock = async (req, res) => {
  try {
    const block = await blockModel.findByIdAndDelete(req.params.blockId);

    if (!block) {
      return res.status(404).json({
        success: false,
        message: "Block not found",
      });
    }

    // Removes its Yjs entry if this page's Y.Doc is currently active.
    deleteYjsBlock(block.pageId, block._id);

    // Makes the next page-block request reload metadata from MongoDB.
    await deleteCachedKey(cacheKeys.pageBlocks(block.pageId));

    return res.status(200).json({
      success: true,
      message: "Block deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete block:", error.stack || error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const createBlock = async (req, res) => {
  try {
    const { pageId } = req.params;
    const { type, content, parentBlockId } = req.body;

    const page = await pageModel.findById(pageId);

    if (!page) {
      return res.status(404).json({
        success: false,
        message: "Page not found",
      });
    }

    const block = await blockModel.create({
      pageId,
      type,
      content,
      parentBlockId: parentBlockId || null,
      createdBy: req.user.userId,
    });

    await deleteCachedKey(cacheKeys.pageBlocks(pageId));

    const initialText =
      typeof content === "string"
        ? content
        : typeof content?.text === "string"
          ? content.text
          : "";

    const addedToActiveYDoc = createYjsBlock(
      pageId,
      block._id,
      initialText
    );

    if (!addedToActiveYDoc) {
      console.log(
        `Block ${block._id} was saved; Yjs will initialize it when the page loads`
      );
    }

    return res.status(201).json({
      success: true,
      block,
    });
  } catch (error) {
    console.error("Failed to create block:", error.stack || error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};




export const createComment = async (req, res) => {
    try {
        const { content } = req.body;
        const { blockId } = req.params;

        if (
            typeof content !== "string" ||
            !content.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Comment content is required"
            });
        }

        const block = await blockModel.findById(blockId);

        if (!block) {
            return res.status(404).json({
                success: false,
                message: "Block not found"
            });
        }

        const comment = await commentModel.create({
            pageId: block.pageId,
            blockId: block._id,
            authorId: req.user.userId,
            content: content.trim()
        });

        return res.status(201).json({
            success: true,
            comment
        });

    } catch (error) {
        console.error("Failed to create comment:", error.message);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}



export const getComments = async (req, res) => {
    try {
        const { blockId } = req.params;

        const block = await blockModel.findById(blockId);

        if (!block) {
            return res.status(404).json({
                success: false,
                message: "Block not found"
            });
        }

        const comments = await commentModel
            .find({
                blockId: block._id
            })
            .populate("authorId", "username")
            .sort({
                createdAt: 1
            });

        return res.status(200).json({
            success: true,
            comments
        });

    } catch (error) {
        console.error("Failed to fetch comments:", error.message);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}


export const deleteComment = async (req, res) => {
    try {
        const { commentId } = req.params;

        if (!mongoose.isValidObjectId(commentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid comment ID"
            });
        }

        const comment = await commentModel.findById(commentId);

        if (!comment) {
            return res.status(404).json({
                success: false,
                message: "Comment not found"
            });
        }

        if (
            comment.authorId.toString() !==
            req.user.userId.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete this comment"
            });
        }

        await comment.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Comment deleted"
        });

    } catch (error) {
        console.error("Failed to delete comment:", error.message);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}


export const updateComment = async (req, res) => {
    try {
        const { commentId } = req.params;
        const { content } = req.body;

        if (!mongoose.isValidObjectId(commentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid comment ID"
            });
        }

        if (
            typeof content !== "string" ||
            !content.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Comment content is required"
            });
        }

        const comment = await commentModel.findById(commentId);

        if (!comment) {
            return res.status(404).json({
                success: false,
                message: "Comment not found"
            });
        }

        if (
            comment.authorId.toString() !==
            req.user.userId.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot edit this comment"
            });
        }

        comment.content = content.trim();

        await comment.save();

        return res.status(200).json({
            success: true,
            comment
        });

    } catch (error) {
        console.error("Failed to update comment:", error.message);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}




export const mentionUser = async (req, res) => {
    try {
        const { blockId } = req.params;
        const { mentionedUserId } = req.body;

        if (!mongoose.isValidObjectId(blockId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid block ID"
            });
        }

        if (
            !mongoose.isValidObjectId(mentionedUserId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid mentioned user ID"
            });
        }

        if (
            mentionedUserId.toString() ===
            req.user.userId.toString()
        ) {
            return res.status(400).json({
                success: false,
                message: "You cannot mention yourself"
            });
        }

        const block = await blockModel.findById(blockId);

        if (!block) {
            return res.status(404).json({
                success: false,
                message: "Block not found"
            });
        }

        const page = await pageModel.findById(
            block.pageId
        );

        if (!page) {
            return res.status(404).json({
                success: false,
                message: "Page not found"
            });
        }

        // Verify the mentioned employee exists
        const mentionedEmployee =
            await employeeModel.findById(
                mentionedUserId
            );

        if (!mentionedEmployee) {
            return res.status(404).json({
                success: false,
                message: "Mentioned employee not found"
            });
        }

        const mention = await mentionModel.create({
            blockId: block._id,
            pageId: page._id,
            workspaceId: page.workspaceId,
            mentionedUser: mentionedEmployee._id,
            mentionedBy: req.user.userId
        });

        await createNotification({
            employeeId: mentionedEmployee._id,
            actorId: req.user.userId,
            type: "mention",
            title: `${req.user.username || "Someone"} mentioned you`,
            entityType: "block",
            entityId: block._id
        });

        return res.status(201).json({
            success: true,
            mention
        });

    } catch (error) {
        console.error(
            "Failed to create mention:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}




