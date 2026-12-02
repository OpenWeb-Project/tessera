import socialImage from "@/assets/brand/tessera-social.png.asset.json";

const socialUrl = `https://tessera-openweb.lovable.app${socialImage.url}`;

export const seo = (title: string, description: string) => ({
  meta: [
    { title: `${title} · Tessera` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · Tessera` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:image", content: socialUrl },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "628" },
    { property: "og:image:alt", content: "Tessera by OpenWeb — Work, brought together. Projects, docs and plans. In one place." },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: socialUrl },
    { name: "twitter:image:alt", content: "Tessera by OpenWeb — Work, brought together." },
  ],
});
