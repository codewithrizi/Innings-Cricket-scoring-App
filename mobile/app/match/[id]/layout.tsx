/** One score screen ships in the app; the match id is read from the #hash. */
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ id: "offline" }];
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
