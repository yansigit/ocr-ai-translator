const audiences = [
  {
    emoji: '\uD83D\uDCD6',
    title: 'Readers',
    description:
      'Moving through multilingual articles, comics, forums, and image-heavy websites.',
  },
  {
    emoji: '\uD83D\uDED2',
    title: 'Shoppers',
    description:
      'Comparing foreign listings, labels, screenshots, and product images.',
  },
  {
    emoji: '\uD83D\uDD0E',
    title: 'Researchers',
    description:
      'Working with scanned references, charts, embedded text, and academic figures.',
  },
  {
    emoji: '\uD83D\uDCBB',
    title: 'Developers & Designers',
    description:
      'Reading UI screenshots, specs, visual documentation, and foreign-language repos.',
  },
];

export default function AudienceSection() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-warm-800 sm:text-4xl">
            Built for everyday reading and research
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-warm-600">
            Whether you browse in one language or ten, Kimchigoose helps you understand what you see.
          </p>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {audiences.map((audience) => (
            <div
              key={audience.title}
              className="rounded-xl bg-white p-6 text-center shadow-sm ring-1 ring-amber-100"
            >
              <div className="text-4xl">{audience.emoji}</div>
              <h3 className="mt-3 text-lg font-semibold text-warm-800">
                {audience.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-warm-600">
                {audience.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
