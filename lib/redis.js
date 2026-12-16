
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

export async function redisCommand(...command) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error("Upstash Redis is not configured");
  const response = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command)
  });
  if (!response.ok) throw new Error(`Redis request failed (${response.status})`);
  const payload = await response.json();
  if (payload.error) throw new Error("Redis command failed");
  return payload.result;
}

export async function getJSON(key) {
  const value = await redisCommand("GET", key);
  if (value === null || value === undefined) return null;
  try { return JSON.parse(value); } catch { throw new Error("Stored Redis data is invalid"); }
}
export async function setJSON(key, value, { nx = false } = {}) {
  const args = ["SET", key, JSON.stringify(value)];
  if (nx) args.push("NX");
  return redisCommand(...args);
}
export async function deleteKey(key) { return redisCommand("DEL", key); }
export async function addToIndex(index, value) { return redisCommand("SADD", index, value); }
export async function removeFromIndex(index, value) { return redisCommand("SREM", index, value); }
export async function readIndex(index) { return redisCommand("SMEMBERS", index); }
