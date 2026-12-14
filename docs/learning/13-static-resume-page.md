# 13. The static resume page

## The idea in plain words

- **Static generation**: the HTML is made once, when we build the site, and the same file is
  sent to everyone. Nothing is computed per visit.
- **Graceful degradation**: when the clever part fails, a simpler part still does the job.
- **SEO**: search engines read HTML. They do not chat, so without this page they would find
  almost nothing about Habib here.

**Analogy:** a building with a smart elevator still has stairs. They need no power, anyone can
use them, and they are the fire exit.

```mermaid
flowchart LR
    K[(knowledge/*.yaml)] -->|every question| L[LLM] --> A[answer + source chips]
    K -->|once, at build time| R["/resume (static HTML)"]
    A -->|"chip: #section-id"| R
    X[AI busy or failed] -->|link in the error| R
```

## Why we did it this way

- **One source, two views.** The chat and the page read the same reviewed files, so they cannot
  contradict each other. In .NET terms: two views over one model, not two copies of the text.
- **The anchor is the knowledge-base ID.** A test renders the real knowledge base and compares
  all anchors with all citable IDs. Add a section without showing it, and the test fails before
  a visitor finds a dead chip.
- **Structured data (JSON-LD)** tells search engines "this page describes a person, with this
  job title". It leaves out email and phone, because it mostly helps scrapers collect them.
- **Escaping `<` in JSON-LD.** Text inside a `<script>` tag could contain `</script>` and end
  it early. Escaping makes that impossible.
- **Print is a second theme.** A visitor in dark mode would print light text on white paper, so
  the dark colours do not apply in print. Link addresses are added, and the site header is
  hidden.
- **Check the print-out, not only the test.** The first version passed every test and still
  printed six pages with a heading alone at the bottom of one. Now it is four.

The trade-off: a change in the YAML files appears only after a new build. For a resume that is
fine, because every change is reviewed and deployed anyway.

## Interview questions

1. **Why keep a non-AI page?** It works when every provider is down, search engines can index
   it, it can be printed, and it is where citations point.
2. **When is static generation the wrong choice?** When content differs per user or changes more
   often than you deploy. Then render per request, or cache with a time limit.
3. **How do you keep the AI answers and the page consistent?** Generate both from one validated
   source, share the IDs, and test that every ID the AI can cite exists on the page.
