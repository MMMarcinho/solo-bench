export const protocol = Object.freeze({version:1});
export function format(value) {
  return String(value).replace(/\s+/g,' ').trim();
}
