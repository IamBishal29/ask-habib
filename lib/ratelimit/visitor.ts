import { createHmac } from "node:crypto";

/**
 * A stable key for one visitor that does not reveal the IP. Keyed, because a plain hash of an
 * IPv4 address can be reversed by trying all 4 billion of them.
 */
export function visitorKey(request: Request, secret: string): string {
  return createHmac("sha256", secret).update(clientNetwork(request)).digest("hex").slice(0, 32);
}

/** Vercel overwrites this header, so a visitor cannot choose their own value there. */
function clientNetwork(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip ? networkOf(ip) : "unknown";
}

/** IPv4 as it is; IPv6 as its /64 network, because one connection owns all addresses in it. */
export function networkOf(ip: string): string {
  const mapped = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(ip)?.[1];
  if (mapped) return mapped;
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(":") : [];
    while (groups.length + end.length < 8) groups.push("0"); // what "::" stands for
    groups.push(...end);
  }
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
}
