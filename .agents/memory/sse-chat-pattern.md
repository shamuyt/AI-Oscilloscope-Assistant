---
name: SSE streaming chat — always reset state in finally block
description: isStreaming must be reset in a finally block after the reader loop, not only on the done event.
---

**Rule:** Wrap the SSE reader loop in try/finally; reset isStreaming and streamingMessage in the finally block unconditionally.

**Why:** If the server sends `{error: ...}` without a `{done: true}`, or the stream closes unexpectedly, the UI stays locked in streaming mode permanently. The try/finally guarantees cleanup regardless of how the stream ends.

**How to apply:**
```typescript
try {
  while (true) { /* reader loop */ }
} finally {
  setIsStreaming(false);
  setStreamingMessage('');
  queryClient.invalidateQueries(...)
}
```
Also handle `data.error` events explicitly in the SSE loop (show toast, don't crash).
