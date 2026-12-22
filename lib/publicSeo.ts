import type { Metadata } from 'next';

export const publicOrigin = new URL('https://knallhart-serviert-publikum-voting.vercel.app');

export const keepOutOfSearch: Metadata = { robots: { index: false, follow: false } };

export function publicPageSeo(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: 'Knallhart serviert', locale: 'de_DE', title, description, url: path },
    twitter: { card: 'summary', title, description },
  };
}
