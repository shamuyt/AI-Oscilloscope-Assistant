import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, chatConversationsTable, chatMessagesTable } from "@workspace/db";
import {
  CreateChatConversationBody,
  GetChatConversationParams,
  DeleteChatConversationParams,
  ListChatMessagesParams,
  SendChatMessageParams,
  SendChatMessageBody,
} from "@workspace/api-zod";
import { streamChatResponse } from "../../lib/aiAnalysis.js";

const router: IRouter = Router();

// List conversations
router.get("/chat/conversations", async (req, res): Promise<void> => {
  const rows = await db.select().from(chatConversationsTable).orderBy(chatConversationsTable.createdAt);

  // Get message counts
  const counts = await db
    .select({ conversationId: chatMessagesTable.conversationId, cnt: count(chatMessagesTable.id) })
    .from(chatMessagesTable)
    .groupBy(chatMessagesTable.conversationId);

  const countMap = Object.fromEntries(counts.map(c => [c.conversationId, Number(c.cnt)]));

  res.json(rows.map(r => ({ ...r, messageCount: countMap[r.id] ?? 0 })));
});

// Create conversation
router.post("/chat/conversations", async (req, res): Promise<void> => {
  const parsed = CreateChatConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [conv] = await db
    .insert(chatConversationsTable)
    .values({ title: parsed.data.title, waveformContext: parsed.data.waveformContext ?? null })
    .returning();

  res.status(201).json({ ...conv, messageCount: 0 });
});

// Get conversation with messages
router.get("/chat/conversations/:id", async (req, res): Promise<void> => {
  const params = GetChatConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [conv] = await db
    .select()
    .from(chatConversationsTable)
    .where(eq(chatConversationsTable.id, params.data.id));

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const messages = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.conversationId, params.data.id))
    .orderBy(chatMessagesTable.createdAt);

  res.json({ ...conv, messages });
});

// Delete conversation
router.delete("/chat/conversations/:id", async (req, res): Promise<void> => {
  const params = DeleteChatConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(chatConversationsTable)
    .where(eq(chatConversationsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // Cascade delete messages
  await db
    .delete(chatMessagesTable)
    .where(eq(chatMessagesTable.conversationId, params.data.id));

  res.sendStatus(204);
});

// List messages in conversation
router.get("/chat/conversations/:id/messages", async (req, res): Promise<void> => {
  const params = ListChatMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const messages = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.conversationId, params.data.id))
    .orderBy(chatMessagesTable.createdAt);

  res.json(messages);
});

// Send message — SSE streaming response
router.post("/chat/conversations/:id/messages", async (req, res): Promise<void> => {
  const params = SendChatMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = SendChatMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const conversationId = params.data.id;
  const userContent = body.data.content;
  const waveformContext = body.data.waveformContext ?? null;

  // Verify conversation exists
  const [conv] = await db
    .select()
    .from(chatConversationsTable)
    .where(eq(chatConversationsTable.id, conversationId));

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // Save user message
  await db.insert(chatMessagesTable).values({
    conversationId,
    role: "user",
    content: userContent,
  });

  // Load message history for context
  const history = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.conversationId, conversationId))
    .orderBy(chatMessagesTable.createdAt);

  const chatMessages = history.map(m => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  let fullResponse = "";
  try {
    for await (const chunk of streamChatResponse(chatMessages, waveformContext)) {
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }

    // Save assistant message
    await db.insert(chatMessagesTable).values({
      conversationId,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "AI service error";
    res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
  }

  res.end();
});

export default router;
