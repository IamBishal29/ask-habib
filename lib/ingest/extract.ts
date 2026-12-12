import { extractText, getDocumentProxy } from "unpdf";

export interface ExtractedDocument {
  name: string;
  pages: number;
  text: string;
}

/** Extracts plain text from a PDF, pages joined by blank lines. */
export async function extractPdf(name: string, data: Uint8Array): Promise<ExtractedDocument> {
  const pdf = await getDocumentProxy(data);
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  return { name, pages: totalPages, text: text.join("\n\n").trim() };
}
