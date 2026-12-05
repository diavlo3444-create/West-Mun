import React from 'react';
import { FileText, Download } from 'lucide-react';
import { usePublicTable, type DocumentRow } from '../lib/content';
import { safeUrl } from '../lib/safe';

/** Background guides, handbooks, rules. Hidden until the first document is added in the admin panel. */
export const DocumentsSection: React.FC = React.memo(() => {
  const docs = usePublicTable<DocumentRow>('documents', []).filter((d) => safeUrl(d.file_url));
  if (docs.length === 0) return null;

  return (
    <section
      id="documents"
      className="relative z-20 py-20 sm:py-24 text-[#EDEAE2] border-t border-[#C6A66B]/18 bg-[#092229]/72 backdrop-blur-sm"
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 md:px-12">
        <div className="flex items-center gap-3 mb-3">
          <span className="w-8 h-px bg-[#C6A66B]/75" />
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#75A9A1]">
            Diplomatic Resources
          </span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-serif text-[#EDEAE2] tracking-tight mb-10"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          Delegate <span className="gold-gradient-text">Documents</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((d) => (
            <a
              key={d.id}
              href={safeUrl(d.file_url)}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-4 p-5 bg-[#0B2A33]/82 border border-[#C6A66B]/25 hover:border-[#C6A66B]/65 rounded-sm transition-colors"
            >
              <FileText className="w-6 h-6 text-[#C6A66B] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                {d.category && (
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#75A9A1] block mb-0.5">
                    {d.category}
                  </span>
                )}
                <h3
                  className="text-base font-serif text-[#EDEAE2] group-hover:text-[#E0C99B] transition-colors"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {d.title}
                </h3>
                {d.description && (
                  <p className="text-xs text-[#EDEAE2]/75 font-light mt-1 leading-relaxed">
                    {d.description}
                  </p>
                )}
              </div>
              <Download className="w-4 h-4 text-[#75A9A1] group-hover:text-[#C6A66B] shrink-0 mt-1 transition-colors" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
});
DocumentsSection.displayName = 'DocumentsSection';
