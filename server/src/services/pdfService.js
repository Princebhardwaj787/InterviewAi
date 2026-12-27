import { PDFParse } from "pdf-parse";

export const extractTextFromPdf = async (buffer) => {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });

  try {
    const result = await parser.getText({ pageJoiner: "" });
    return String(result?.text || "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } finally {
    try {
      await parser.destroy();
    } catch {
      // Ignore cleanup errors after a failed parse.
    }
  }
};
