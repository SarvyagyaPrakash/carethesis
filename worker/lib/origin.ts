export function isAllowedOrigin(
  originHeader: string | undefined,
  requestUrl: string,
  appEnv?: string,
): boolean {
  if (!originHeader) return true;
  let originUrl: URL;
  let reqUrl: URL;
  try {
    originUrl = new URL(originHeader);
    reqUrl = new URL(requestUrl);
  } catch {
    return false;
  }

  if (originUrl.host === reqUrl.host) return true;
  if (
    appEnv === "development" &&
    (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1")
  ) {
    return true;
  }
  return false;
}
