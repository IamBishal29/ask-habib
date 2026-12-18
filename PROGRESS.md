# Progress

## Current
- Milestone: M5 Quality and launch (M1-M4 done)
- Issue: #24 Vercel deploy, PR #52 open (code side done)
- Branch: `feat/24-vercel-deploy`
- Next step: after Syed merges #52, he imports the repo in the Vercel dashboard (decided
  2026-12-18) and adds the variables from `docs/deploy.md`. Then run
  `pnpm smoke https://<project>.vercel.app --production --ask` and check the Vercel logs
- Owed for #49 (merged as PR #51 without it): a full `pnpm evals` run of `chat-system@4` on fresh Groq
  quota. Expected: traps 14/15 (`injection-pasted-email` is #50). Put the scores in a PR #51
  comment and in the README (#25)
- #50 after #24: compare a server-side repair, another Groq model (ADR) and few-shot pairs
- `.env.example` should list `SITE_URL=` (only for a custom domain). Claude may not read `.env*`
  files, so Syed adds that line
- After launch: read `pnpm questions` at least once a month, entries expire after 30 days
- Not done in #22: in a real run the JD match used 846 of its 900 output tokens for 11
  requirements (the limit is 15). A longer job description may be cut off, which means broken
  JSON, a retry and the fallback. Test a long one; raising the limit touches ADR 0002 and 0004
- Do not deploy publicly without the Upstash keys: the limits are off without them

## Done
- Plan agreed (docs/PRD.md): Next.js on Vercel Hobby, Gemini Flash + Groq fallback,
  full-context grounding, JD match included
- Privacy rule: no national ID, no salary info anywhere
- Agent kit added (CLAUDE.md, skills, settings)
- Kickoff: ARCHITECTURE.md, ADRs 0001 (stack), 0002 (full context, KB budget 8,000
  tokens), 0003 (Gemini + Groq, no billing); learning note 00-how-we-work
- #3: Zod schema (strict, prefixed IDs; certifications, languages, awards optional),
  loader skipping drafts, notes as Markdown + front matter; `yaml` + `zod` added
- #4: deterministic Markdown renderer with `[id]` markers, budget constants
  (warn 6,000 / max 8,000), real-KB budget test (skips until #6)
- #5: `pnpm ingest` (unpdf -> local redaction -> Gemini structured output ->
  git-ignored `knowledge/*.draft.yaml`), `--dry-run` mode. Dry run on the 6 CVs: ~9.6k
  tokens, no ID/salary/personal data found (only phone numbers)
- #6: real ingest with gemini-3.5-flash (no schema issues), reviewed knowledge base
  committed: 31 sections, ~2,400 tokens; project `context` field added; public CV PDF
  `public/Syed_Ahasan_Habib_CV.pdf` (AI Engineer variant, metadata checked)
- #7: `lib/llm`: provider adapters (Gemini `gemini-3.5-flash` with minimal thinking,
  Groq `qwen/qwen3.8-27b`), `withFallback` policy (15 s timeout, retry once on 5xx,
  fallback on 429/timeout/other), `streamCompletion` (fallback only before first token),
  content-free logging; SDK default `onError` silenced (it logged request bodies)
- #8: `prompts/chat-system.md` v1 (grounding, inline `[section-id]` citations, fixed refusal
  sentence, user text is data), `lib/prompts` loader, `promptVersion` in every LLM log
  event, 13-case eval baseline (`pnpm evals --provider gemini|groq|both`). Groq 13/13;
  Gemini not scored on the final text (daily quota used up)
- #9: `POST /api/chat` streams an AI SDK UI message stream; `lib/guardrails/citations.ts`
  removes unknown `[section-id]` markers mid-stream; final `data-result` event. Server
  bundle limited to reviewed knowledge and prompts (raw CVs on this machine were being traced)
- Groq primary, Gemini fallback (ADR 0004, PR #33): about 60 vs 20 questions per
  day. Groq free: 200,000 tokens/day, 8,000 tokens/minute (about 2 questions). Use this when
  setting #18's cap; evals share the same supply
- #10: `lib/guardrails/numbers.ts` compares number + unit with the knowledge base; one
  retry with `prompts/number-retry.md` v1, then a caveat. Cannot catch a real number
  attached to the wrong fact
- #11: refusal sentences defined once in `lib/guardrails/refusal.ts` (`unknown`,
  `out_of_scope`), prompt `chat-system` v2, `refusal` with contact and CV link in the final
  event, 16 eval cases, `pnpm evals --only <ids>`. Known limit: refusals are in English.
  Final v2 text scored on Groq 2026-12-14: known 6/6, traps 10/10
- #12: chat UI in `components/chat` with `useChat`, `react-markdown` (no HTML, no images) and
  `next-themes` (ADR 0005); browser logic in `lib/chat/client.ts` and `view.ts`; component
  tests with Testing Library + jsdom. Fixed: the Geist font was never applied
- #13: welcome screen with 4 suggested questions (`lib/chat/suggestions.ts`, each must be a known
  eval case), header with Contact popover and CV, `publicContact()` allow-list; contact details
  are read at build time
- #14: source chips under each answer (`components/chat/sources.tsx`), built only from the
  final event's checked citations; they open in a new tab to keep the conversation
- #15: static `/resume` from the knowledge base (`components/resume`), anchors = section IDs
  (tested against the real knowledge base), metadata + JSON-LD without email/phone, print
  styles, Resume link in the header
- #16: `POST /api/jd-match` (`lib/jd-match`): the model must quote the knowledge base and the
  server checks every quote; exact skill names are matched in code. Groq `openai/gpt-oss-20b`
  for JSON only (ADR 0006, Syed's decision). After the merge: good fit was only 2/5 stable, so
  listed skill names are now also looked up in the job description, prompt `jd-match` v2. Groq
  over 3 runs: 3/3 good fit, 3/3 poor fit, no false match under injection. Gemini not scored on v2. Shared `lib/api/http.ts`; bad JSON is retried once
- #17: `/jd-match` page (`components/jd-match`, `lib/jd-match/client.ts`): matches with quotes and
  source chips, "not evidenced" and gaps as separate lists, no score. Linked from the header and
  the welcome screen. Shared `components/section-chip.tsx` and `lib/api/error-message.ts`
- #18: `lib/ratelimit` (ADR 0007, Syed's decisions): sliding 24 hours, chat 15 per visitor / 60 in
  total, JD match 5 / 30, requests allowed if Upstash fails; keyed IP hash; 429 `rate_limited`
- #18 checked against the real Upstash database on 2026-12-15 (JD match: 6th request gets a 429,
  another visitor is not affected, about 60 ms per check)
- #19: `lib/guardrails/scope.ts` declines a message only if every part is clearly out of scope, with
  no LLM call; `injection.ts` marks visitor text as data and flags patterns in the log. Prompts
  `chat-system` v3 and `jd-match` v3: Groq 16/16 and 9/9 (3 runs). Gemini not scored on v3
- #20: `components/service-error.tsx`, one error card for chat and JD match (resume, CV, contact),
  driven by the API's error code; "Try again" only where it can help. Checked with the production
  build without API keys. Missing keys are logged as `no_llm_provider_configured`
- #21: `lib/questions` (ADR 0008, Syed's decisions): all chat questions, masked, 30 days, notice on
  the welcome screen. Written with `after`, read with `pnpm questions`. Checked against the real
  Upstash database, including the expiry. `lib/redis.ts` is shared with the rate limiter
- #22: 40 eval cases (25 known, 15 traps), scoring and targets in `evals/score.ts` with unit tests,
  `--repeat`, `--resume`, scores on the Action's run page. Baseline `chat-system` v3 on Groq: known
  24/25, traps 14/15, no invented citation in 40 answers. The "implies the use of LLMs" hedge did not
  come back and is now forbidden in `llm-projects`. Gemini not scored
- #23: `e2e/chat-flow.spec.ts` runs the real page, route and Groq SDK against a fake Groq server
  (`e2e/support`), chosen with `GROQ_TEST_URL` (localhost only). End-to-end tests now use port 3100
  with Gemini and Upstash blanked, and run in CI. Checked by switching the citation filter off
- #49: prompt `chat-system` v4 (contact and format questions in scope), stricter eval check
  `refusal: false`; injection half-refusal split to #50 (Syed). Merged as PR #51
- #24 (code): `metadataBase` from `SITE_URL` or Vercel's production domain, `noindex` outside
  production, `pnpm smoke` (`lib/smoke`), `docs/deploy.md` with variables per environment
- Scaffold: Next.js 16 + TS strict + Tailwind 4 + shadcn/ui, ESLint + Prettier, Vitest,
  Playwright (desktop + 360 px), CI and on-demand evals workflows, PR template, README

## Decisions made (2026-12-12)
- Evals: custom TypeScript script, not promptfoo
- No Cloudflare Turnstile; Upstash rate limits only
- Site may show email, LinkedIn, GitHub, city/country and phone
- Syed works 5+ hours/day
- #3: `yaml` parser, one file per section type, Markdown notes with front matter,
  optional certifications/languages/awards sections
- No AI attribution lines in commits or PRs
- #5: Gemini structured output for ingest, unpdf (PDF only), drop personal details
  (DOB, parents, religion, marital status, nationality, street address); `tsx` for scripts
- #6: headline "AI Engineer and Principal Software Engineer", displayName "Habib";
  project contexts: BJIT client (Rakuten Drone, GCC Mealkun, Densan Reams, Densan Pharma
  Inventory), BJIT (IKINARI PDF, Manmen KAIGIO, TalentLens), personal (ShopAssist, Job
  Scout AI, Hishab); Genweb2 kept as-is; public CV = AI Engineer variant
- #7: Groq fallback model `qwen/qwen3.8-27b` (Llama 3.3 retired; gpt-oss reasoning tokens
  eat the budget); KB budget revised to max 5,000 / warn 4,000 (Groq free = 8,000 TPM)

## Decisions waiting for Syed
- Optional: look for a Gemini model with a higher daily limit (now 20 requests/day), to strengthen
  the fallback and make the 40 evals fit in a day
- Run `pnpm evals --provider gemini --resume` on two or three days for a full Gemini score, and
  `pnpm evals:jd --provider gemini`. Best after prompt v4, which starts the score over
- Update the commented `GROQ_MODEL` line in `.env.example` to `qwen/qwen3.8-27b` if not done
- Create free accounts/keys: Gemini (AI Studio), Groq, Upstash, Vercel (sign in with GitHub)
- Add `GEMINI_API_KEY` and `GROQ_API_KEY` as GitHub Actions secrets before M5 evals

## Log
- 2026-12-12: PRD and agent kit created
- 2026-12-12: kickoff: architecture, ADRs, scaffold, CI; labels, milestones and issues #3-#25 created
- 2026-12-12: kickoff PRs #1, #2 merged; #3 schema and loader PR opened
- 2026-12-12: #3 merged; #4 renderer and budget PR opened
- 2026-12-12: #4 merged; #5 ingest PR opened
- 2026-12-12: #5 merged; #6 reviewed knowledge base PR opened
- 2026-12-12: #6 merged (M1 done); #7 LLM provider interface PR opened
- 2026-12-13: #7 merged; #8 chat system prompt PR opened
- 2026-12-13: #8 merged; #9 chat route PR opened
- 2026-12-13: #9 and Groq primary (PR #33) merged; #10 number check PR opened
- 2026-12-14: #10 merged; #11 honest refusal PR opened
- 2026-12-14: #11 merged (M2 done); #12 chat interface PR opened
- 2026-12-14: #12 merged; #13 welcome screen PR opened
- 2026-12-14: #13 merged; #14 citation chips PR opened
- 2026-12-14: #14 merged; #15 resume page PR opened
- 2026-12-14: #15 merged; #16 JD match route PR opened
- 2026-12-14: #16 merged (PR #40); follow-up fix for skipped requirements opened
- 2026-12-15: #16 follow-up merged (PR #41); #17 JD match page PR opened
- 2026-12-15: #17 merged (PR #42, M3 done); #18 rate limiting PR opened
- 2026-12-15: #18 merged (PR #43); #19 scope guard PR opened
- 2026-12-15: #19 merged (PR #44); #20 AI busy fallback PR opened
- 2026-12-15: #20 merged (PR #45); #21 question log PR opened (M4 complete after merge)
- 2026-12-15: #21 merged (PR #46, M4 done)
- 2026-12-16: #22 eval suite PR opened
- 2026-12-16: #22 merged (PR #47); #23 end-to-end chat test PR opened
- 2026-12-16: #23 merged (PR #48); #49 created from the eval results
- 2026-12-18: #49 draft PR #51 (prompt v4, stricter eval check); injection case split to #50
- 2026-12-18: #49 merged (PR #51); #24 deploy PR #52 opened (dashboard import, Syed's choice)
