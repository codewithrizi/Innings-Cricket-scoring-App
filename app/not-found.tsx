import Link from "next/link";

export default function NotFound() {
  return (
    <div className="px-5 pt-24 text-center">
      <p className="text-[48px] font-bold tabular text-steel-700">404</p>
      <p className="mt-2 text-lg font-semibold">Page not found</p>
      <Link href="/" className="btn-primary mt-6">
        Go home
      </Link>
    </div>
  );
}
