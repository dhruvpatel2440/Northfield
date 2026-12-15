import { getPublicSiteConfiguration } from "@/lib/public-site";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { SiteHeader } from "../components/site/SiteHeader";
import { SiteFooter } from "../components/site/SiteFooter";
import { Toaster } from "../components/ui/sonner";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: () => getPublicSiteConfiguration(),
  head: ({ loaderData, matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Northfield Studio" },
      { name: "description", content: "Websites, graphics and Canva products for cafés, shops, salons, gyms and student organisations." },
      { name: "author", content: "Northfield Studio" },
      { name: "theme-color", content: "#151710" },
      { property: "og:title", content: "Northfield Studio" },
      { property: "og:description", content: "Websites, graphics and Canva products for cafés, shops, salons, gyms and student organisations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(!loaderData?.indexable ? [{ name: "robots", content: "noindex, nofollow" }] : []),
    ],
    links: [
      ...(loaderData?.indexable && loaderData.origin ? [{ rel: "canonical", href: loaderData.origin + (matches.at(-1)?.pathname ?? "/") }] : []),
      { rel: "preload", href: "/fonts/inter-latin-wght-normal.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      { rel: "preload", href: "/fonts/space-grotesk-latin-wght-normal.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // Space and Console previews use their own app shell instead of the marketing header/footer.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const appShell = pathname.startsWith("/space") || pathname.startsWith("/console");
  const landingTheme = ["/work", "/services/web", "/services/design", "/market", "/pricing", "/about", "/cart", "/checkout", "/start", "/book", "/login", "/legal"].some((route) => pathname === route || pathname.startsWith(route + "/"));

  return (
    <QueryClientProvider client={queryClient}>
      {appShell ? (
        <Outlet />
      ) : (
        <>
          <SiteHeader dark={false} />
          <main id="main" tabIndex={-1} className={landingTheme ? "landing-theme" : undefined}>
            {/* Required: nested routes render here. */}
            <Outlet />
          </main>
          <SiteFooter key={pathname} showProjectCta={pathname !== "/start"} />
        </>
      )}
      <Toaster />
    </QueryClientProvider>
  );
}
