/**
 * The reference printed on a receipt.
 *
 * There is no booking-number column, and inventing one would mean a counter and a
 * migration. The id is a cuid: immutable, unique, and already carried by every link. The
 * last six characters are enough to read out over the phone and are unique in practice, so
 * one helper feeds the page, the image and the short link and they can never disagree.
 */
export function bookingRef(id: string): string {
  return "TCH-" + id.slice(-6).toUpperCase();
}

/** the code half of a short link: what `/r/<code>` resolves */
export function refCode(id: string): string {
  return id.slice(-6).toLowerCase();
}
