import { NextResponse, type NextRequest } from "next/server";

// HTTP Basic Auth in front of the whole app: it is an internal tool with no
// user accounts, so one shared username and password (from env vars) is
// enough. Without them the app refuses every request, except in `next dev`.
export function proxy(request: NextRequest) {
  const user = process.env.BASIC_AUTH_USER;
  const password = process.env.BASIC_AUTH_PASSWORD;

  if (!user || !password) {
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    return new NextResponse("Basic Auth is not configured", { status: 503 });
  }

  const header = request.headers.get("authorization");
  if (header?.startsWith("Basic ")) {
    let decoded = "";
    try {
      decoded = atob(header.slice("Basic ".length));
    } catch {
      // Malformed header: fall through to the 401 below.
    }
    const separator = decoded.indexOf(":");
    if (
      separator !== -1 &&
      safeEqual(decoded.slice(0, separator), user) &&
      safeEqual(decoded.slice(separator + 1), password)
    ) {
      return NextResponse.next();
    }
  }

  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="SocialRadar CRM"' },
  });
}

// Compares every character so the response time does not reveal how much of
// the credential matched.
function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
