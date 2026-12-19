import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { POLICIES } from "@/lib/site-copy";

export const Route = createFileRoute("/policy/$id")({
  loader: ({ params }) => {
    const policy = POLICIES.find((p) => p.id === params.id);
    if (!policy) throw notFound();
    return { title: policy.title, lead: policy.sections[0]?.[1] ?? "" };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Vedoy` },
          { name: "description", content: loaderData.lead.slice(0, 155) },
          { property: "og:title", content: `${loaderData.title} — Vedoy` },
          { property: "og:description", content: loaderData.lead.slice(0, 155) },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary" },
        ]
      : [{ title: "Vedoy" }, { name: "robots", content: "noindex" }],
  }),
  errorComponent: () => <Missing />,
  notFoundComponent: () => <Missing />,
  component: PolicyPage,
});

function Missing() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <p className="text-lg text-foreground">We couldn't find that page.</p>
      <Link to="/" className="mt-2 inline-block font-semibold text-primary hover:underline">
        Back to the shop
      </Link>
    </main>
  );
}

function PolicyPage() {
  const { id } = Route.useParams();
  const policy = POLICIES.find((p) => p.id === id);
  if (!policy) return <Missing />;
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">{policy.title}</h1>
      <div className="mt-8 space-y-6">
        {policy.sections.map(([heading, body]) => (
          <section key={heading} className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-foreground">{heading}</h2>
            <p className="text-[17px] leading-relaxed text-foreground">{body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
