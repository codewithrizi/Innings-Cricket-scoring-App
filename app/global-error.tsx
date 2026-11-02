"use client";

import ErrorScreen from "@/components/ErrorScreen";

/** Catches errors in the root layout itself. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#F1F5F2" }}>
        <ErrorScreen error={error} reset={reset} />
      </body>
    </html>
  );
}
