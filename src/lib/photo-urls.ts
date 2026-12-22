/** the sibling a small copy of an upload lives at: same name, "-sm" before the extension */
export function smallVariant(url: string): string {
  return url.replace(/\.(jpe?g|png|webp)$/i, "-sm.$1");
}
