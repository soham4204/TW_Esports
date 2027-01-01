/**
 * Resolves unique, descriptive SEO titles and meta descriptions for R7 Esports articles,
 * preventing generic duplicate titles (e.g. "Brawl stars") when a full article title exists.
 */
export function resolveArticleSeoTitle(article) {
  if (!article) return 'Article | R7 Esports';
  const rawTitle = String(article.title || '').trim();
  const rawSeoTitle = String(article.seoTitle || '').trim();

  if (!rawSeoTitle) {
    return `${rawTitle || 'Article'} | R7 Esports`;
  }

  const isGenericSeoTitle =
    /^brawl\s*stars?$/i.test(rawSeoTitle) ||
    (rawSeoTitle.length < 15 && rawTitle.length > rawSeoTitle.length);

  const chosen = isGenericSeoTitle && rawTitle ? rawTitle : rawSeoTitle;
  return `${chosen} | R7 Esports`;
}

export function resolveArticleSeoDescription(article) {
  const fallback = 'Read competitive Brawl Stars and esports news on R7 Esports.';
  if (!article) return fallback;
  const rawDesc = String(article.description || '').trim();
  const rawSeoDesc = String(article.seoDescription || '').trim();

  if (!rawSeoDesc) {
    return rawDesc || fallback;
  }

  if (rawSeoDesc.length < 20 && rawDesc.length > rawSeoDesc.length) {
    return rawDesc;
  }

  return rawSeoDesc;
}
