// Reads and shrinks photos in the browser.

export interface PhotoFacts { lat?: number; lng?: number; date?: string }

/** Where and when the photo was taken, if the camera wrote it down. */
export async function readFacts(file: File): Promise<PhotoFacts> {
  const { default: exifr } = await import("exifr");
  const [gps, tags] = await Promise.all([
    exifr.gps(file).catch(() => undefined),
    exifr.parse(file, { pick: ["DateTimeOriginal"], reviveValues: false }).catch(() => undefined),
  ]);
  const facts: PhotoFacts = {};
  // Some phones write 0,0 when they had no fix.
  if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude) && (gps.latitude || gps.longitude)) {
    facts.lat = gps.latitude;
    facts.lng = gps.longitude;
  }
  const day = /^(\d{4}):(\d{2}):(\d{2})/.exec(tags?.DateTimeOriginal ?? "");
  if (day && day[1] !== "0000") facts.date = `${day[1]}-${day[2]}-${day[3]}`;
  return facts;
}

function draw(image: HTMLImageElement, longestSide: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, longestSide / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => (blob ? resolve({ blob, width: canvas.width, height: canvas.height }) : reject(new Error("This device ran out of memory. Try fewer photos at a time."))),
    "image/jpeg", quality,
  ));
}

/** Shrinks a photo for the web. Redrawing also drops its hidden data, GPS included. */
export async function shrink(file: File): Promise<{ large: Blob; thumb: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error(/hei[cf]/i.test(file.type + file.name)
        ? "This browser can't open HEIC photos. Add it from your iPhone, or export it as JPEG."
        : "This file isn't a photo the browser can open.");
    });
    const large = await draw(image, 2000, 0.82);
    const thumb = await draw(image, 720, 0.78);
    return { large: large.blob, thumb: thumb.blob, width: large.width, height: large.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
