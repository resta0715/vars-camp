import Link from "next/link";
import {
  LEGAL_OPERATOR,
  LEGAL_UPDATED_AT,
  type LegalSection,
} from "@/lib/legal-content";

function Section({ section }: { section: LegalSection }) {
  return (
    <section className="mt-12">
      <p className="text-xs font-semibold tracking-wide text-brand-600">{section.eyebrow}</p>
      <h2 className="mt-2 text-2xl font-bold text-gray-900">{section.title}</h2>
      <p className="mt-3 text-sm leading-7 text-gray-600">{section.lead}</p>
      <div className="mt-6 space-y-8">
        {section.articles.map((article) => (
          <article key={`${section.title}-${article.title}`}>
            <h3 className="text-base font-semibold text-gray-900">
              {article.number ? `${article.number}　${article.title}` : article.title}
            </h3>
            {article.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-sm leading-7 text-gray-700">
                {paragraph}
              </p>
            ))}
            {article.bullets && article.bullets.length > 0 && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-7 text-gray-700">
                {article.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function LegalDoc({
  title,
  description,
  sections,
  altLink,
  updatedAt,
}: {
  title: string;
  description: string;
  sections: LegalSection[];
  altLink?: { href: string; label: string };
  updatedAt?: string;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-wide text-brand-600">V ACADEMY</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">{title}</h1>
          <p className="mt-3 text-sm leading-7 text-gray-600">{description}</p>
          <p className="mt-2 text-xs text-gray-500">
            制定日 {updatedAt ?? LEGAL_UPDATED_AT}　運営 {LEGAL_OPERATOR}
          </p>
          {altLink && (
            <p className="mt-4 text-sm">
              <Link href={altLink.href} className="font-medium text-brand-600 hover:underline">
                {altLink.label}
              </Link>
            </p>
          )}
          {sections.map((section) => (
            <Section key={section.title} section={section} />
          ))}
        </div>
      </main>
    </div>
  );
}
