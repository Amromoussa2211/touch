import type { Metadata, Viewport } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { dirOf } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { cookies } from "next/headers";
import { LocaleProvider } from "@/components/t";
import { Splash } from "@/components/splash";
import { ButterflyCursor } from "@/components/butterfly-cursor";
import { DispatchTick } from "@/components/dispatch-tick";
import { StaleChunkGuard } from "@/components/stale-chunk-guard";

export const metadata: Metadata = {
  title: "Touch · لمسة",
  description: "صالونات وسبا قريبة منك، احجزي موعدك في ثواني وادفعي في الصالون.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Touch" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

// every screen is per-request: the language and the session both come from cookies
export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FAF8FF",
};

import { DEFAULT_BRAND } from "@/lib/brand";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const jar = await cookies();
  const theme = jar.get("touch_theme")?.value;
  return (
    <html lang={locale} dir={dirOf(locale)} data-theme={theme === "dark" ? "dark" : theme === "light" ? "light" : undefined}
      data-brand={DEFAULT_BRAND} suppressHydrationWarning>
      <head>
        <script
          // before the first paint: follow the phone when the user has not chosen
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;if(!d.dataset.theme){var s=localStorage.getItem("touch_theme");if(s){d.dataset.theme=s;}else if(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches){d.dataset.theme="dark";}}if(!d.dataset.brand){d.dataset.brand=localStorage.getItem("touch_brand")||"violet";}}catch(e){}})();`,
          }}
        />
        <link rel="preload" href="/fonts/noto-sans-arabic-400-arabic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/noto-kufi-arabic-400-arabic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <LocaleProvider locale={locale}>
          <StaleChunkGuard />
          <Splash />
          <ButterflyCursor />
      <DispatchTick />
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
