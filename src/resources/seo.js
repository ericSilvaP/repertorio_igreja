// IMPORTANT: Replace with your own domain address - it's used for SEO in meta tags and schema
const baseURL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

// metadata for pages
const meta = {
  home: {
    path: "/",
    title: "Repertório da Igreja",
    description: "Catálogo de músicas e repertórios dos ministérios da igreja.",
    image: "/images/og/home.jpg",
    canonical: baseURL,
    robots: "index,follow",
    alternates: [{ href: baseURL, hrefLang: "pt-BR" }],
  },
  // add more routes and reference them in page.tsx
};

// default schema data
const schema = {
  logo: "",
  type: "Organization",
  name: "Repertório da Igreja",
  description: meta.home.description,
  email: "",
};

export { meta, schema, baseURL };
