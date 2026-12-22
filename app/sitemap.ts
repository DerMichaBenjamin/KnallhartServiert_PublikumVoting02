import type { MetadataRoute } from 'next';
import { publicOrigin } from '@/lib/publicSeo';

// Keep this stable: the vote redirect and its active slug change by round.
// Published result details are already linked from this public archive.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL('/ergebnisse', publicOrigin).href }];
}
