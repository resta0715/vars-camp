/** サロン名のゆれ（空白・全角）を揃えて比較する。空は一致にしない。 */
export function salonKey(name: string | null | undefined): string {
  if (!name) return "";
  return name.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
}

export function sameSalon(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const left = salonKey(a);
  const right = salonKey(b);
  return left.length > 0 && left === right;
}
