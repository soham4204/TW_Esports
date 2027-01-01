import { resolveArticleSeoTitle, resolveArticleSeoDescription } from './articleSeo';

describe('articleSeo helpers', () => {
  test('replaces generic Brawl stars seoTitle with full article title', () => {
    expect(
      resolveArticleSeoTitle({
        title: 'Brawl stars world championship 2026',
        seoTitle: 'Brawl stars'
      })
    ).toBe('Brawl stars world championship 2026 | R7 Esports');

    expect(
      resolveArticleSeoTitle({
        title: 'Brawl stars X IShowSpeed',
        seoTitle: 'Brawlstars'
      })
    ).toBe('Brawl stars X IShowSpeed | R7 Esports');
  });

  test('preserves descriptive seoTitle when specific', () => {
    expect(
      resolveArticleSeoTitle({
        title: 'Brawl stars Balance changes',
        seoTitle: 'Brawlstars Balance changes'
      })
    ).toBe('Brawlstars Balance changes | R7 Esports');
  });

  test('falls back to full description when seoDescription is too short', () => {
    expect(
      resolveArticleSeoDescription({
        description: 'Free Brawl pass event brawl stars',
        seoDescription: 'Community event'
      })
    ).toBe('Free Brawl pass event brawl stars');
  });
});
