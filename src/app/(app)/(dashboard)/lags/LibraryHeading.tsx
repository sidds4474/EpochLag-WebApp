"use client";

import { usePathname } from "next/navigation";
import { useSelectMode } from "./selectMode";

// Header row: title on the left (varies by active sub-tab); on mobile
// the tabs row's header-right actions (search icon + Select on People,
// Filters + Select on All) render here so they sit on the app's top
// bar rather than crammed into the pill row. Desktop renders them in
// LagsTabs.
function titleForPath(pathname: string): string {
  if (pathname.startsWith("/lags/timeline")) return "Lags by Timeline";
  if (pathname.startsWith("/lags/people")) return "Lags by People";
  if (pathname.startsWith("/lags/places")) return "Lags by Places";
  return "Lags";
}

export default function LagsHeading() {
  const { headerRight } = useSelectMode();
  const pathname = usePathname() ?? "";
  const title = titleForPath(pathname);
  return (
    <div className="flex items-center justify-between gap-[12px] mb-[16px]">
      <h1 className="font-ivy font-normal text-[#232323] text-[24px] md:text-[28px] leading-[1.15]">
        {title}
      </h1>
      <div className="md:hidden flex items-center gap-[8px]">
        {headerRight}
      </div>
    </div>
  );
}
