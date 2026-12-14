import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
    >
      {children}
    </a>
  ),
};

/**
 * Renders model output, which is untrusted input. react-markdown drops raw HTML and unsafe
 * URLs such as `javascript:`. Images are dropped too: browsers load them without a click, so
 * an injected image URL could send the conversation to another site.
 *
 * Memoised, so a new token re-parses only the answer that changed.
 */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="[&_code]:bg-muted space-y-3 leading-7 wrap-anywhere [&_code]:rounded [&_code]:px-1 [&_code]:font-mono [&_code]:text-sm [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        components={components}
        skipHtml
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
