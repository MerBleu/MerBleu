import { PDFParse } from "pdf-parse";

export interface PdfResult {
  text: string;
  numPages: number;
}

export async function extractPdfText(buffer: Buffer): Promise<PdfResult> {
  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: new Uint8Array(buffer) });
    const result = await parser.getText();
    return { text: result.text ?? "", numPages: result.total ?? 0 };
  } catch (err) {
    console.error("PDF parse failed:", err);
    return { text: "", numPages: 0 };
  } finally {
    await parser?.destroy().catch(() => {});
  }
}
