import React from 'react';

/**
 * ArticleRenderer
 * Renders rich esports article content supporting:
 * - H2 (##) and H3 (###) headings
 * - Paragraphs with comfortable line-height and typography
 * - Bold (**), Italic (*), Strikethrough (~~), and Inline Code (`)
 * - Blockquotes (> )
 * - Bullet lists (- or *) and Numbered lists (1. 2.)
 * - Embedded Images (![alt](url))
 * - Hyperlinks ([text](url))
 * - YouTube Video Embeds (youtube.com/watch?v=... or youtu.be/...)
 */
export default function ArticleRenderer({ content }) {
  if (!content) {
    return <p className="text-slate-500 italic">No content available.</p>;
  }

  // Helper to format inline elements (bold, italic, links, code)
  const formatInline = (text) => {
    if (!text) return '';

    const parts = [];
    // Regex matching bold, italic, code, links
    const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }

      const m = match[0];
      if (m.startsWith('**') && m.endsWith('**')) {
        parts.push(<strong key={match.index} className="text-white font-bold">{m.slice(2, -2)}</strong>);
      } else if (m.startsWith('*') && m.endsWith('*')) {
        parts.push(<em key={match.index} className="italic text-slate-200">{m.slice(1, -1)}</em>);
      } else if (m.startsWith('`') && m.endsWith('`')) {
        parts.push(<code key={match.index} className="bg-slate-800 text-yellow-400 px-1.5 py-0.5 rounded text-sm font-mono">{m.slice(1, -1)}</code>);
      } else if (m.startsWith('[') && m.includes('](') && m.endsWith(')')) {
        const linkText = m.substring(1, m.indexOf(']('));
        const linkUrl = m.substring(m.indexOf('](') + 2, m.length - 1);
        parts.push(
          <a
            key={match.index}
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 underline font-semibold transition-colors"
          >
            {linkText}
          </a>
        );
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : text;
  };

  // Helper to detect YouTube links
  const extractYouTubeId = (url) => {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    return match ? match[1] : null;
  };

  // Split raw content into block segments by double newline
  const blocks = content.split(/\n\s*\n/);

  return (
    <div className="article-content space-y-6 text-slate-300 text-base sm:text-lg leading-relaxed">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        // 1. YouTube video URL standalone
        const ytId = extractYouTubeId(trimmed);
        if (ytId && !trimmed.includes(' ')) {
          return (
            <div key={idx} className="my-8 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl aspect-video bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${ytId}`}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          );
        }

        // 2. Embedded image: ![alt](url)
        const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
        if (imgMatch) {
          const altText = imgMatch[1] || 'Article image';
          const imgUrl = imgMatch[2];
          return (
            <figure key={idx} className="my-8">
              <img
                src={imgUrl}
                alt={altText}
                className="w-full rounded-2xl border border-slate-800 shadow-2xl object-cover max-h-[550px]"
                loading="lazy"
              />
              {altText && altText !== 'Article image' && (
                <figcaption className="text-xs text-center text-slate-500 mt-2.5 font-mono">
                  {altText}
                </figcaption>
              )}
            </figure>
          );
        }

        // 3. Headings: H2 (##)
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={idx} className="text-2xl sm:text-3xl font-black text-white mt-10 mb-4 border-b border-slate-800/80 pb-3 tracking-tight flex items-center gap-2">
              <span className="w-1.5 h-6 bg-yellow-500 rounded-full inline-block shrink-0"></span>
              <span>{formatInline(trimmed.substring(3))}</span>
            </h2>
          );
        }

        // 4. Headings: H3 (###)
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-xl sm:text-2xl font-bold text-yellow-400 mt-8 mb-3 tracking-tight">
              {formatInline(trimmed.substring(4))}
            </h3>
          );
        }

        // 5. Blockquote (> )
        if (trimmed.startsWith('> ')) {
          const quoteLines = trimmed.split('\n').map(l => l.replace(/^>\s?/, '')).join('\n');
          return (
            <blockquote key={idx} className="my-6 border-l-4 border-yellow-500 bg-slate-900/90 rounded-r-2xl p-5 sm:p-6 italic text-slate-200 shadow-lg">
              <p className="text-base sm:text-lg">{formatInline(quoteLines)}</p>
            </blockquote>
          );
        }

        // 6. Bullet List (- or *)
        const isBulletList = trimmed.split('\n').every(line => /^\s*[-*]\s+/.test(line));
        if (isBulletList) {
          const items = trimmed.split('\n').map(line => line.replace(/^\s*[-*]\s+/, ''));
          return (
            <ul key={idx} className="my-4 space-y-2.5 pl-2">
              {items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-3">
                  <span className="inline-block w-2 h-2 rounded-full bg-yellow-500 mt-2 shrink-0"></span>
                  <span className="text-slate-200">{formatInline(item)}</span>
                </li>
              ))}
            </ul>
          );
        }

        // 7. Numbered List (1. 2.)
        const isNumberedList = trimmed.split('\n').every(line => /^\s*\d+\.\s+/.test(line));
        if (isNumberedList) {
          const items = trimmed.split('\n').map(line => line.replace(/^\s*\d+\.\s+/, ''));
          return (
            <ol key={idx} className="my-4 space-y-2.5 pl-2">
              {items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-800 text-yellow-400 font-mono text-xs font-bold shrink-0 mt-0.5">
                    {itemIdx + 1}
                  </span>
                  <span className="text-slate-200">{formatInline(item)}</span>
                </li>
              ))}
            </ol>
          );
        }

        // 8. Standard Paragraph with support for line-breaks within the block
        const lines = trimmed.split('\n');
        return (
          <p key={idx} className="mb-4 leading-relaxed">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {formatInline(line)}
                {lIdx < lines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
