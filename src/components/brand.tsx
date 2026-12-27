import Link from "next/link";
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="DriftGuard home">
      <svg width="29" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M3 4h14l12 10-5 12H8l4-8H4l4-7H1z M13 10l-2 4h9l-4 7h5l3-7-7-4z"
        />
      </svg>
      DriftGuard
    </Link>
  );
}
