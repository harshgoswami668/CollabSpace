import redis from "../config/redis.js";

const TTL_SECONDS = 60;

export const cacheKeys = {
  page: pageId => `collabspace:cache:page:${pageId}`,
  pageBlocks: pageId => `collabspace:cache:page:${pageId}:blocks`,
};

export async function getCachedJson(key) {
  try {
    const value = await redis.get(key);
    return value === null ? null : JSON.parse(value);
  } catch (error) {
    console.error("Redis cache read failed:", error.message);
    return null;
  }
}

export async function setCachedJson(key, value) {
  try {
    await redis.set(key, JSON.stringify(value), "EX", TTL_SECONDS);
  } catch (error) {
    console.error("Redis cache write failed:", error.message);
  }
}

export async function deleteCachedKey(key) {
  try {
    await redis.del(key);
  } catch (error) {
    console.error("Redis cache invalidation failed:", error.message);
  }
}