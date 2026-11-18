export type BrandKey = 'maryann' | 'victor';

export interface BrandProfile {
  key: BrandKey;
  path: string;
  name: string;
  role: string;
  tagline: string;
  introduction: string;
  aboutTitle: string;
  about: string;
  topics: string[];
  theme: 'sage' | 'plum';
  portraitUrl?: string;
  portraitAlt?: string;
  aboutImageUrl?: string;
  aboutImageAlt?: string;
}

export interface ContentPreview {
  eyebrow: string;
  title: string;
  description: string;
  href: string;
  action: string;
}

export interface ContentItem {
  id: string;
  brand: BrandKey;
  type: 'book' | 'article' | 'resource' | 'music';
  title: string;
  summary: string;
  publishedAt?: string;
  isFeatured: boolean;
  coverUrl?: string;
  imageUrl?: string;
  readingTime?: string;
  isPreview?: boolean;
  slug?: string;
}

export interface EditorialArticleSection {
  heading: string;
  paragraphs: string[];
  image?: {
    src: string;
    alt: string;
    caption: string;
  };
  pullQuote?: string;
}

export interface EditorialArticle {
  slug: string;
  brand: BrandKey;
  category: string;
  title: string;
  summary: string;
  readingTime: string;
  heroImage: string;
  heroAlt: string;
  heroCaption: string;
  sections: EditorialArticleSection[];
  note?: string;
}

export interface BrandCardData {
  name: string;
  focus: string;
  description: string;
  href: string;
  initial: string;
  theme: 'sage' | 'plum';
  topics: string[];
  imageUrl: string;
  imageAlt: string;
}
