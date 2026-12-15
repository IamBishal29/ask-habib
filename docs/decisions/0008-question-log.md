# 0008. Anonymous question log

- Status: accepted
- Date: 2026-12-15
- Deciders: Syed Ahasan Habib

## Context

To extend the knowledge base we need to know what visitors ask and what the bot cannot answer. But
questions are free text: people may type names, phone numbers or other private details.

## Decision

- Store **every chat question, masked**, with the hour, the outcome and the provider.
- **Never store** the IP, the visitor key, a conversation ID, the answer or a job description.
- **Masking by code:** emails, links, handles, amounts, long numbers and "I'm <Name>". Of questions
  about salary, identity or private life only the topic is kept, if known.
- **Deleted after at most 30 days.** Each day is one Redis list with its own expiry date.
- **Visitors are told** on the welcome screen.
- Written after the response is finished. If that fails, the visitor does not notice.
- Read with `pnpm questions` on Syed's machine. There is no admin page.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **All questions (chosen)** | Gaps and popular topics; shows wrong answers that looked fine | Keeps more text | Chosen |
| Only unanswered questions | Least data | Hides what visitors care about | Rejected |
| 7 or 90 days | More private, or longer trends | Easy to miss, or more to lose | Rejected |
| No notice | Cleaner screen | Visitors do not know; GDPR expects it | Rejected |
| Analytics service | Dashboards | Another company gets the text; cookies | Rejected |
| Admin page | Convenient | Needs a login, which is one more thing to attack | Rejected |

## Consequences

- Masking is not complete ("the recruiter from Acme"). The short lifetime and the notice cover the
  rest. The log is "without identifiers", not guaranteed anonymous.
- Without a conversation ID, a question such as "And before that?" has no context.
- Questions from preview deployments and local runs are kept apart by environment.
- The text comes from strangers. Do not paste it into an AI tool as instructions.
