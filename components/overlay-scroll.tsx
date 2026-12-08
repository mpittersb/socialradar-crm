"use client";

import {
  OverlayScrollbarsComponent,
  type OverlayScrollbarsComponentProps,
} from "overlayscrollbars-react";
import "overlayscrollbars/overlayscrollbars.css";
import { cn } from "@/lib/utils";

// Scroll container with the same overlay scrollbars as the CRM grid: hidden
// until you scroll and never reserving layout space. Use it instead of a plain
// `overflow-auto` so every scrollable area in the app looks the same.
export function OverlayScroll({
  className,
  options,
  ...props
}: OverlayScrollbarsComponentProps) {
  return (
    <OverlayScrollbarsComponent
      className={cn("overlay-scroll", className)}
      options={{
        ...options,
        scrollbars: {
          theme: "os-theme-dark",
          autoHide: "scroll",
          autoHideDelay: 700,
          ...(options || undefined)?.scrollbars,
        },
      }}
      {...props}
    />
  );
}
