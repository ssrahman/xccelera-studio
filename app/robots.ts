import type { MetadataRoute } from "next";

// The product is unannounced: every deployment keeps every crawler out.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
