import { createChatHandler, defaultChatDeps } from "@/lib/chat/handler";

/** Worst case before the first token: 15 s timeout x 2 attempts x 2 providers (ADR 0003). */
export const maxDuration = 60;

export const POST = createChatHandler(defaultChatDeps);
