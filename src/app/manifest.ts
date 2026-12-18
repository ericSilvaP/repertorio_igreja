import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "Repertório da Igreja", short_name: "Repertório", description: "Catálogo de repertório musical da igreja.", start_url: "/", display: "standalone", background_color: "#faf7f2", theme_color: "#a8481f", lang: "pt-BR", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }, { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }] };
}
