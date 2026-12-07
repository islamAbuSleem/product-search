const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
}

const steps = [
  {
    title: "Search",
    description: "Describe what you want in plain words.",
    icon: (
      <svg {...iconProps}>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
    ),
  },
  {
    title: "Compare",
    description: "We compare stores and put the lowest price first.",
    icon: (
      <svg {...iconProps}>
        <path d="M4 7h10M4 12h16M4 17h7" />
        <circle cx="17" cy="7" r="2" />
        <circle cx="14" cy="17" r="2" />
      </svg>
    ),
  },
  {
    title: "Go to the store",
    description: "Buy from the merchant, not from us.",
    icon: (
      <svg {...iconProps}>
        <path d="M4 9h16l-1.2 10.5a1.5 1.5 0 0 1-1.5 1.3H6.7a1.5 1.5 0 0 1-1.5-1.3L4 9Z" />
        <path d="M8.5 9V6.5a3.5 3.5 0 0 1 7 0V9" />
      </svg>
    ),
  },
]

export function HowItWorks() {
  return (
    <section aria-label="How it works" className="max-w-4xl mx-auto w-full">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-md">
        {steps.map((step, index) => (
          <div
            key={step.title}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg p-lg shadow-card text-center sm:text-left"
          >
            <div className="w-10 h-10 rounded-full bg-primary-fixed text-primary flex items-center justify-center mb-md mx-auto sm:mx-0">
              {step.icon}
            </div>
            <p className="text-label-sm text-secondary mb-1">Step {index + 1}</p>
            <h2 className="text-title-md text-on-surface mb-1">{step.title}</h2>
            <p className="text-body-md text-on-surface-variant">{step.description}</p>
          </div>
        ))}
      </div>
      <p className="text-label-md text-secondary text-center mt-md">
        Prices come from Google Shopping. We do not sell anything.
      </p>
    </section>
  )
}
