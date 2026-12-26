'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

interface FaqItem {
  q: string;
  a: string;
}

interface FaqSectionProps {
  items: FaqItem[];
}

export default function FaqSection({ items }: FaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq-section" className="bg-white venuo-section scroll-mt-12">
      <div className="venuo-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Sticky title left */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <h2 className="type-section text-ink">Questions</h2>
            <p className="mt-3 text-[17px] text-grey max-w-[34ch]">
              Clear answers about slot locks, advance holds, and cancellations.
            </p>
          </div>

          {/* Accordion right */}
          <div className="lg:col-span-7 divide-y divide-rule border-t border-b border-rule">
            {items.map((item, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `faq-panel-${idx}`;
              const triggerId = `faq-trigger-${idx}`;
              return (
                <div key={item.q}>
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? null : idx)}
                      className="w-full py-6 flex items-center justify-between gap-6 text-left cursor-pointer group"
                    >
                      <span className="text-[19px] font-medium text-ink leading-snug">
                        {item.q}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-full bg-mist inline-flex items-center justify-center shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-45 text-areca' : 'text-ink'
                        }`}
                        style={{ transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
                        aria-hidden="true"
                      >
                        <Plus className="w-4 h-4" />
                      </span>
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className="accordion-content"
                    data-open={isOpen}
                  >
                    <div className="accordion-inner">
                      <p className="pb-6 text-[16px] text-grey leading-relaxed max-w-[60ch]">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
