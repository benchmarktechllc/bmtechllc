import Link from "next/link";

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-bold text-gray-900">Control Room</h1>
      <p className="mt-4 text-gray-800">Placeholder page.</p>
      <p className="mt-6">
        <Link href="/" className="text-blue-800 underline">
          Back to home
        </Link>
      </p>
    </main>
  );
}
