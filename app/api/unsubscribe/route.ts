import { NextResponse, type NextRequest } from "next/server";
import { unsubscribeByToken } from "@/lib/family/unsubscribe";

/**
 * One-click unsubscribe (RFC 8058) for the List-Unsubscribe header on
 * Family announcements. Mail apps POST here; a plain visit (GET) only
 * shows the confirm page, so link scanners can't unsubscribe anyone.
 */
export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  try {
    await unsubscribeByToken(token);
  } catch {
    return new NextResponse("Please try again.", { status: 500 });
  }
  return new NextResponse("You have been unsubscribed.", { status: 200 });
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  const url = new URL("/unsubscribe", request.nextUrl.origin);
  if (token) url.searchParams.set("t", token);
  return NextResponse.redirect(url, 303);
}
