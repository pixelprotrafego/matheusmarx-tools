import { saveAs } from "file-saver";
import JSZip from "jszip";

export function downloadBlob(blob: Blob, filename: string) {
  saveAs(blob, filename);
}

/** Numera nomes repetidos: no zip, o segundo "foto.webp" apagaria o primeiro. Maiúsculas contam como iguais, como no Windows. */
function uniqueNames(names: string[]): string[] {
  const taken = new Set(names.map((n) => n.toLowerCase()));
  const used = new Set<string>();
  return names.map((name) => {
    let out = name;
    if (used.has(name.toLowerCase())) {
      const [, base, ext] = name.match(/^(.+?)(\.[^.]+)?$/)!;
      for (let n = 2; taken.has(out.toLowerCase()); n++) out = `${base} (${n})${ext ?? ""}`;
    }
    taken.add(out.toLowerCase());
    used.add(out.toLowerCase());
    return out;
  });
}

export async function downloadAsZip(
  files: { name: string; blob: Blob }[],
  zipName: string
) {
  const zip = new JSZip();
  const names = uniqueNames(files.map((f) => f.name));
  files.forEach((f, i) => zip.file(names[i], f.blob));
  const out = await zip.generateAsync({ type: "blob" });
  saveAs(out, zipName);
}

export function replaceExt(name: string, newExt: string): string {
  return name.replace(/\.[^.]+$/, "") + "." + newExt.replace(/^\./, "");
}

export function bytesToBlob(bytes: Uint8Array, type: string): Blob {
  // Workaround for TS narrowing of ArrayBufferLike vs ArrayBuffer.
  const buf = bytes.slice().buffer;
  return new Blob([buf], { type });
}