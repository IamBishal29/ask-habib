/**
 * Streaming citation validator. The model proposes inline `[section-id]` markers; only IDs
 * that exist in the knowledge base reach the browser. Invented ones are removed and counted.
 *
 * The prompt reserves square brackets for citations, so every bracketed text counts as a
 * citation, except Markdown links: `[text](url)`.
 */
export interface CitationFilter {
  /** Feed the next chunk; returns the text that is safe to send now. */
  push(chunk: string): string;
  /** Call once at the end; returns held-back text and drops a cut-off marker. */
  end(): string;
  /** Valid IDs in order of first use. */
  readonly cited: string[];
  /** Markers that contained at least one ID that does not exist. */
  readonly invalidCount: number;
}

const MARKER = /^([ \t]*)\[([^[\]\n]*)\]/;
/** An unclosed bracket longer than this is ordinary text, so stop holding it back. */
const MAX_MARKER_LENGTH = 200;

export function createCitationFilter(isKnown: (id: string) => boolean): CitationFilter {
  const cited = new Set<string>();
  let invalidCount = 0;
  let buffer = "";

  /** Returns the marker rewritten with its known IDs only; empty if none are left. */
  function validate(leadingSpace: string, content: string): string {
    const ids = content.split(/[\s,;`]+/).filter(Boolean);
    const known = ids.filter(isKnown);
    if (known.length < ids.length) invalidCount++;
    for (const id of known) cited.add(id);
    return known.length > 0 ? leadingSpace + known.map((id) => `[${id}]`).join(" ") : "";
  }

  function drain(final: boolean): string {
    let out = "";
    const release = (length: number) => {
      out += buffer.slice(0, length);
      buffer = buffer.slice(length);
    };

    while (buffer) {
      // Spaces before a marker are held with it, so dropping a marker leaves no gap.
      release(buffer.search(/[ \t]*(\[|$)/));
      const bracket = buffer.indexOf("[");
      if (bracket === -1) {
        if (final) release(buffer.length);
        return out;
      }

      const marker = MARKER.exec(buffer);
      if (marker) {
        const next = buffer[marker[0].length];
        if (next === undefined && !final) return out; // "(" may follow and make it a link
        if (next === "(") {
          release(marker[0].length);
        } else {
          out += validate(marker[1] ?? "", marker[2] ?? "");
          buffer = buffer.slice(marker[0].length);
        }
        continue;
      }

      const rest = buffer.slice(bracket + 1);
      if (/[[\n]/.test(rest) || rest.length > MAX_MARKER_LENGTH) {
        release(bracket + 1); // not a marker: ordinary text
      } else if (final) {
        invalidCount++; // the answer was cut off inside a marker
        buffer = "";
      } else {
        return out; // wait for the closing bracket
      }
    }
    return out;
  }

  return {
    push(chunk) {
      buffer += chunk;
      return drain(false);
    },
    end: () => drain(true),
    get cited() {
      return [...cited];
    },
    get invalidCount() {
      return invalidCount;
    },
  };
}
