import { siteName } from "@/lib/site";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{siteName}</h1>
      <p className="text-muted-foreground">
        Ask about Habib&apos;s experience and projects. The chat is coming soon.
      </p>
    </main>
  );
}
