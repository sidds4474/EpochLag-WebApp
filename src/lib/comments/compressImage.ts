// Client-side JPEG re-encode at quality 0.7 — matches the mobile
// pipeline's compression step. Picked PNGs can be multi-MB (screenshots
// especially); re-encoding typically shaves a 1 MB PNG to ~100 KB and
// saves 20+ seconds on the Cloudinary upload.
//
// Returns a Blob (not a File) plus the real pixel dimensions so the
// row can be rendered at the right aspect ratio while the upload is
// still pending.

export type CompressedImage = {
  blob: Blob;
  fileName: string;
  mimeType: "image/jpeg";
  fileSize: number;
  width: number;
  height: number;
};

// Cap the long edge so a 12 MP photo doesn't end up as an 8 MB JPEG.
// Comments render at most a few hundred pixels tall in the row; 2048
// gives plenty of headroom for the lightbox and keeps the payload small.
const MAX_EDGE = 2048;
const QUALITY = 0.7;

export async function compressCommentImage(file: File): Promise<CompressedImage> {
  const bitmap = await loadBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d context unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  // Release the decoded source once we've drawn — some browsers hold
  // the full-res bitmap in GPU memory otherwise.
  if ("close" in bitmap && typeof bitmap.close === "function") {
    bitmap.close();
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY),
  );
  if (!blob) throw new Error("JPEG encode failed");

  return {
    blob,
    fileName: `comment-photo-${Date.now()}.jpg`,
    mimeType: "image/jpeg",
    fileSize: blob.size,
    width,
    height,
  };
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to HTMLImageElement */
    }
  }
  return await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image decode failed"));
    };
    img.src = url;
  });
}
