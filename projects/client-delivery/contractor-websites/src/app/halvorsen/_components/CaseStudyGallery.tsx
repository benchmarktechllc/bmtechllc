import Image from "next/image";
import type { ImageRef } from "@/lib/types";

export function CaseStudyGallery({ images }: { images: ImageRef[] }) {
  return (
    <ul aria-label="Gallery" className="grid gap-4 sm:grid-cols-2">
      {images.map((img) => (
        <li key={img.src}>
          <Image
            src={img.src}
            alt={img.alt}
            width={1200}
            height={800}
            sizes="(min-width: 1280px) 600px, (min-width: 640px) 50vw, 100vw"
            className="h-auto w-full"
          />
        </li>
      ))}
    </ul>
  );
}
