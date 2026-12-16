/**
 * Stands in for Groq's streaming API in the end-to-end tests. Playwright starts it.
 *
 * It sends the first half of its answer, then waits until the test calls `POST /release/<run id>`.
 * So the test can prove that text arrives before the answer is complete, without timers. The run
 * id comes from the question, which keeps parallel tests apart.
 */
import { createServer, type IncomingMessage } from "node:http";

import { FAKE_GROQ_KEY, FAKE_GROQ_PORT } from "./fake-groq-config";

const FIRST_HALF = ["Habib works at ", "**BJIT Limited** [exp-bj"];
/** The marker is cut in two, as real models do, and the second source does not exist. */
const SECOND_HALF = ["it-2021].", " He once worked at a bank [exp-inv", "ented-bank]."];

const released = new Map<string, PromiseWithResolvers<void>>();
function gate(runId: string) {
  const found = released.get(runId) ?? Promise.withResolvers<void>();
  released.set(runId, found);
  return found;
}

async function readBody(request: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of request) body += String(chunk);
  return body;
}

createServer(async (request, response) => {
  const url = request.url ?? "/";
  if (request.method === "GET") return response.end("ready");

  const release = /^\/release\/([\w-]+)$/.exec(url)?.[1];
  if (release) {
    gate(release).resolve();
    return response.end();
  }

  const body = await readBody(request);
  const runId = /run ([\w-]+)/.exec(body)?.[1];
  const refuse = (status: number, message: string) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: { message, type: "fake_groq" } }));
  };
  if (url !== "/chat/completions") return refuse(404, `unexpected path ${url}`);
  if (request.headers.authorization !== `Bearer ${FAKE_GROQ_KEY}`) return refuse(401, "wrong key");
  // The real prompt with the real knowledge base must have been sent.
  if (!runId || !body.includes("[exp-bjit-2021]")) return refuse(400, "unexpected prompt");

  response.writeHead(200, { "content-type": "text/event-stream" });
  const send = (delta: object, finishReason: string | null = null) => {
    const choices = [{ index: 0, delta, finish_reason: finishReason }];
    const chunk = {
      id: "fake",
      object: "chat.completion.chunk",
      created: 0,
      model: "fake",
      choices,
    };
    response.write(`data: ${JSON.stringify(chunk)}\n\n`);
  };
  for (const content of FIRST_HALF) send({ role: "assistant", content });
  await gate(runId).promise;
  for (const content of SECOND_HALF) send({ content });
  send({}, "stop");
  response.end("data: [DONE]\n\n");
}).listen(FAKE_GROQ_PORT, "127.0.0.1");
