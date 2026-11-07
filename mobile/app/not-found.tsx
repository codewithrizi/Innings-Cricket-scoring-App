"use client";

import { useEffect } from "react";
import { SERVER } from "../lib/server";

/** Screens not in the app yet open from the live server. */
export default function NotFound() {
  useEffect(() => {
    location.replace(SERVER + location.pathname + location.search + location.hash);
  }, []);
  return null;
}
