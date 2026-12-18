export const maxPermitBytes = 10 * 1024 * 1024;
const formats = {
  pdf: ["application/pdf", "%PDF-"],
  jpg: ["image/jpeg", "\xff\xd8\xff"],
  png: ["image/png", "\x89PNG\r\n\x1a\n"],
  webp: ["image/webp", "RIFF"]
};

export async function inspectPermitFile(file) {
  const extension = file.name.split(".").pop().toLowerCase().replace(/^jpeg$/, "jpg");
  const format = Object.hasOwn(formats, extension) && formats[extension];
  if (!format || !file.size || file.size > maxPermitBytes) {
    throw new Error("Choose a PDF, JPG, PNG or WebP file up to 10 MB.");
  }
  const [type, signature] = format;
  const header = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  if (!header.startsWith(signature) || (extension === "webp" && header.slice(8) !== "WEBP")) {
    throw new Error("The file contents don’t match its extension. Choose another file.");
  }
  return { type, extension };
}

export function permitFilePath(uid, id, key) {
  if (!uid || !id || [uid,id].some(part => part.includes("/")) ||
      !/^[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/.test(key)) {
    throw new Error("Invalid attachment reference.");
  }
  return `users/${uid}/permit-documents/${id}/${key}`;
}
