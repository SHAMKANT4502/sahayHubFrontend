// Only in-app paths like /account are allowed. Blocks values like //evil.com or /\evil.com.
export function safeReturnUrl(url: string | null | undefined, fallback = '/'): string {
  return url && /^\/(?![/\\])/.test(url) ? url : fallback;
}