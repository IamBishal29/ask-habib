import { Chat } from "@/components/chat/chat";
import { SiteHeader } from "@/components/site-header";
import { publicContact } from "@/lib/chat/contact";
import { loadKnowledgeBase } from "@/lib/knowledge";

// Read once at module scope, so the page stays static and works when the AI is down.
const contact = publicContact(await loadKnowledgeBase());

export default function Home() {
  return (
    <div className="flex h-dvh flex-col">
      <SiteHeader contact={contact} isHeading />
      <main className="flex min-h-0 flex-1 flex-col">
        <Chat contact={contact} />
      </main>
    </div>
  );
}
