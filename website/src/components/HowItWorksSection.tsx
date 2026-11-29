const steps = [
  {
    number: '1',
    title: 'Select a region',
    description:
      'Click the extension icon or press Ctrl+Shift+Y, then drag to select any area on the page. You can also right-click an image.',
  },
  {
    number: '2',
    title: 'Capture',
    description:
      'Kimchigoose captures only the area you choose — nothing else on the page is sent or processed.',
  },
  {
    number: '3',
    title: 'Extract & Translate',
    description:
      'OCR extracts the text from the captured region and the extension translates it into your target language.',
  },
  {
    number: '4',
    title: 'Review',
    description:
      'See the result inline on the page or in the side panel. Copy it, save it to history, or retry with different settings.',
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-warm-800 sm:text-4xl">
            How it works
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-warm-600">
            Four simple steps from selection to translation.
          </p>
        </div>

        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.number} className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-amber-600 text-xl font-bold text-white shadow-lg shadow-amber-500/25">
                {step.number}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-warm-800">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-warm-600">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
