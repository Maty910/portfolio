/** Warms the cache while the pointer or focus is on a trigger, so the dialog opens with the image. */
export function preloadCertificate(image: string): void {
  const img = new Image();
  img.decoding = "async";
  img.src = encodeURI(image);
}
