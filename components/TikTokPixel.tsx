"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { NEW_SIGNUP_COOKIE, TIKTOK_PIXEL_ID, ttIdentify, ttPage, ttTrack } from "@/lib/tiktok";

/** Loads the TikTok Pixel (when an ID is set) and sends a page view on every page. Not on /admin. */
export default function TikTokPixel() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const enabled = Boolean(TIKTOK_PIXEL_ID) && !pathname.startsWith("/admin");

  // The base code sends the first page view; this sends one for each page
  // visited after that (the site changes pages without a full reload).
  const firstPage = useRef(true);
  useEffect(() => {
    if (!enabled) return;
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    ttPage();
  }, [enabled, pathname]);

  // A Google sign-in that just created an account (cookie set by auth.ts).
  useEffect(() => {
    if (!enabled || !session?.user?.email) return;
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${NEW_SIGNUP_COOKIE}=`))) return;
    document.cookie = `${NEW_SIGNUP_COOKIE}=; Max-Age=0; path=/`;
    ttIdentify({ email: session.user.email }).then(() => ttTrack("CompleteRegistration"));
  }, [enabled, session?.user?.email]);

  if (!enabled) return null;
  return (
    <Script id="tiktok-pixel" strategy="afterInteractive">
      {`!function (w, d, t) {
  w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
  ttq.load(${JSON.stringify(TIKTOK_PIXEL_ID)});
  ttq.page();
}(window, document, 'ttq');`}
    </Script>
  );
}
