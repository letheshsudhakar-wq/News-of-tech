import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "News of Tech — The Living Newspaper",
    short_name: "News of Tech",
    start_url: "/",
    display: "standalone",
    theme_color: "#f5f1e8",
    background_color: "#f5f1e8",
    icons: [192, 512].flatMap((size) =>
      (["any", "maskable"] as const).map((purpose) => ({
        src: "/press-" + size + ".png",
        sizes: size + "x" + size,
        type: "image/png",
        purpose,
      })),
    ),
  };
}
