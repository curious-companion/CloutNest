/**
 * Injects a 1×1 tracking pixel and wraps all links with the click-redirect proxy.
 */
export function injectTracking(opts: {
  html: string;
  recipientId: string;
  backendUrl: string;
}): string {
  const { html, recipientId, backendUrl } = opts;

  // Wrap every <a href="..."> link
  const withClickTracking = html.replace(
    /<a\s+([^>]*?)href=["']([^"']+)["']([^>]*?)>/gi,
    (_, before, url, after) => {
      const tracked = `${backendUrl}/api/email/track/click/${recipientId}?url=${encodeURIComponent(url)}`;
      return `<a ${before}href="${tracked}"${after}>`;
    }
  );

  // Append open-tracking pixel before </body>
  const pixel = `<img src="${backendUrl}/api/email/track/open/${recipientId}" width="1" height="1" alt="" style="display:none" />`;

  if (/<\/body>/i.test(withClickTracking)) {
    return withClickTracking.replace(/<\/body>/i, `${pixel}</body>`);
  }
  return withClickTracking + pixel;
}
