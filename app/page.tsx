import { Chat } from "@/components/chat/chat";
import { ThemeToggle } from "@/components/theme-toggle";
import { siteName } from "@/lib/site";

export default function Home() {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center justify-between border-b px-4 py-2">
        <h1 className="text-lg font-semibold tracking-tight">{siteName}</h1>
        <ThemeToggle />
      </header>
      <main className="flex min-h-0 flex-1 flex-col">
        <Chat />
      </main>
    </div>
  );
}
