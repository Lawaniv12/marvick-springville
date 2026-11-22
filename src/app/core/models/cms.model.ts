export type ContentKind = 'article' | 'story' | 'action_plan' | 'resource' | 'book';
export type ContentStatus = 'draft' | 'review' | 'approved' | 'published' | 'archived';
export type CmsRole = 'admin' | 'editor' | 'reviewer' | 'user';
export type CategoryKind = 'topic' | 'situation';

export interface ContentEntry {
  id: string;
  kind: ContentKind;
  status: ContentStatus;
  slug: string;
  title: string;
  excerpt: string;
  body: { blocks: ContentBlock[] };
  category_id: string | null;
  cover_media_id: string | null;
  published_at: string | null;
  reviewed_at: string | null;
  price_minor: number | null;
  product_media_id: string | null;
  cover_url?: string;
  cover_alt?: string;
  sources: string[];
  medical_review_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContentBlock {
  type: 'paragraph' | 'heading' | 'list';
  text: string;
}

export interface ContentCategory {
  id: string;
  kind: CategoryKind;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
}

export interface ContentTag {
  id: string;
  slug: string;
  name: string;
}

export interface CmsMedia {
  id: string;
  title: string;
  alt_text: string | null;
  bucket: 'health-media' | 'digital-products';
  object_path: string;
  mime_type: string;
  size_bytes: number;
  is_private: boolean;
  created_at: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: 'pending' | 'active' | 'unsubscribed' | 'failed';
  consent_at: string;
  created_at: string;
}

export interface BookOrder {
  id: string;
  buyer_email: string;
  amount_minor: number;
  currency: string;
  paystack_reference: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  paid_at: string | null;
  created_at: string;
  content_entries: { title: string } | null;
}

export interface ContentDraft {
  kind: ContentKind;
  slug: string;
  title: string;
  excerpt: string;
  body: { blocks: ContentBlock[] };
  status: ContentStatus;
  price_minor?: number | null;
  category_id?: string | null;
  cover_media_id?: string | null;
  product_media_id?: string | null;
  sources: string[];
  medical_review_note?: string | null;
}
