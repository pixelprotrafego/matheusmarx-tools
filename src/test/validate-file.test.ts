import { describe, expect, it } from "vitest";
import { BATCH_LIMITS, checkBatch } from "@/lib/validate-file";

describe("limite do Unir PDF", () => {
  it("aceita até 100 PDFs", () => {
    expect(BATCH_LIMITS.pdfsPerMerge).toBe(100);
    expect(checkBatch(100, BATCH_LIMITS.pdfsPerMerge, "PDFs")).toBeNull();
  });
  it("recusa 101 PDFs com mensagem", () => {
    expect(checkBatch(101, BATCH_LIMITS.pdfsPerMerge, "PDFs")).toContain("100 PDFs");
  });
});
