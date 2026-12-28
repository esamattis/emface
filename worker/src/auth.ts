/**
 * Checks the bearer token of the request. The Worker knows only the SHA-256 checksum of the token,
 * in hex. A fast hash is enough, because the tokens are 256 random bits. Without a checksum
 * nothing is let in.
 */
export async function isAuthorized(
    request: Request,
    checksum: string | undefined,
): Promise<boolean> {
    const [, token] =
        /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "") ??
        [];
    if (!token || !checksum) {
        return false;
    }
    const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(token),
    );
    const hex = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
    ).join("");
    return hex === checksum;
}
