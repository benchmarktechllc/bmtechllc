import { Gallery } from "@/components/shared/Gallery";
import { gallery } from "@/data/marrow";

export function GallerySection() {
  return (
    <section id="gallery" aria-labelledby="gallery-heading">
      <h2 id="gallery-heading" className="font-heading text-3xl font-semibold">
        Gallery
      </h2>
      <p className="text-muted mt-3 max-w-prose">
        Kitchens and bathrooms we have rebuilt, and the materials we start from.
        Open any photo to see it larger.
      </p>
      <div className="mt-8">
        <Gallery tabs={gallery} label="Project gallery" />
      </div>
    </section>
  );
}
