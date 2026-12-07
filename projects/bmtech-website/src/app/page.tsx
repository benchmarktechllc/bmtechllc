import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-bold text-gray-900">BMTech website concepts</h1>
      <p className="mt-4 text-gray-800">Choose a concept to explore.</p>
      <ul className="mt-6 space-y-3">
        <li>
          <Link href="/blueprint" className="text-blue-800 underline">
            Blueprint
          </Link>
        </li>
        <li>
          <Link href="/control-room" className="text-blue-800 underline">
            Control Room
          </Link>
        </li>
      </ul>
    </main>
  );
}
