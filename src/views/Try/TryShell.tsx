"use client";

import { useRef, type ReactNode } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import SiteHeader from "../HomePageV2/SiteHeader";
import SiteFooter from "../HomePageV2/SiteFooter";
import { useSiteChrome } from "../HomePageV2/useSiteChrome";
import "../HomePageV2/HomePage.css";
import "./Try.css";

// Wraps every /try/* page with the marketing site chrome (SiteHeader +
// SiteFooter) and the shared hp2 reveal-on-scroll + mobile drawer wiring.
// Each step owns its own inner <section> and primary CTA. Also mounts
// the Google Maps APIProvider so LocationModal (ported from the authed
// composer) can do Places Autocomplete inside the trial flow.

const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

export default function TryShell({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useSiteChrome(rootRef);

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={["places"]}>
      <div className="hp2" ref={rootRef}>
        <SiteHeader />
        <main className="try-main">{children}</main>
        <SiteFooter />
      </div>
    </APIProvider>
  );
}
