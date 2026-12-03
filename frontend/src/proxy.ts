import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, authEnabled, validToken } from "@/lib/auth";

// Protege todo el sitio con el acceso de la demostración, salvo la página de ingreso y los archivos estáticos
export async function proxy(req: NextRequest) {
  if (!authEnabled()) return NextResponse.next();
  if (await validToken(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return Response.json({ error: "Sesión requerida" }, { status: 401 });
  const url = new URL("/login", req.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|api/login|_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
