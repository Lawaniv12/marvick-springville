import { Injectable, inject } from '@angular/core';
import { ContentDraft, ContentEntry, ContentKind, ContentCategory, CmsMedia, NewsletterSubscriber, ContentTag, BookOrder } from '../models/cms.model';
import { SupabaseClientService } from './supabase-client.service';

@Injectable({ providedIn: 'root' })
export class ContentDataService {
  private readonly supabase = inject(SupabaseClientService);

  async listPublished(kinds?: ContentKind[], limit = 12, categoryId?: string): Promise<ContentEntry[]> {
    const client = this.supabase.requireClient();
    let query = client.from('content_entries').select('*')
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .order('published_at', { ascending: false })
      .limit(limit);
    if (kinds?.length) query = query.in('kind', kinds);
    if (categoryId) query = query.eq('category_id', categoryId);
    const { data, error } = await query;
    if (error) throw error;
    return this.attachCoverUrls(data as ContentEntry[]);
  }

  async getPublishedBySlug(slug: string): Promise<ContentEntry | null> {
    const { data, error } = await this.supabase.requireClient()
      .from('content_entries').select('*').eq('slug', slug)
      .eq('status', 'published').lte('published_at', new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const [entry] = await this.attachCoverUrls([data as ContentEntry]);
    return entry;
  }

  async listActiveCategories(kind?: ContentCategory['kind']): Promise<ContentCategory[]> {
    let query = this.supabase.requireClient().from('categories').select('*')
      .eq('is_active', true).order('sort_order').order('name');
    if (kind) query = query.eq('kind', kind);
    const { data, error } = await query;
    if (error) throw error;
    return data as ContentCategory[];
  }

  async listCmsCategories(): Promise<ContentCategory[]> {
    const { data, error } = await this.supabase.requireClient().from('categories')
      .select('*').order('sort_order').order('name');
    if (error) throw error;
    return data as ContentCategory[];
  }

  async createCategory(category: Pick<ContentCategory, 'kind' | 'slug' | 'name' | 'description'>): Promise<void> {
    const { error } = await this.supabase.requireClient().from('categories').insert(category);
    if (error) throw error;
  }

  async listTags(): Promise<ContentTag[]> {
    const { data, error } = await this.supabase.requireClient().from('tags').select('*').order('name');
    if (error) throw error;
    return data as ContentTag[];
  }

  async listEntryTagIds(contentId: string): Promise<string[]> {
    const { data, error } = await this.supabase.requireClient().from('content_tags')
      .select('tag_id').eq('content_id', contentId);
    if (error) throw error;
    return data.map(row => row.tag_id as string);
  }

  async replaceEntryTags(contentId: string, tagIds: string[]): Promise<void> {
    const { error } = await this.supabase.requireClient().rpc('replace_content_tags', {
      p_content_id: contentId,
      p_tag_ids: tagIds,
    });
    if (error) throw error;
  }

  async createTag(slug: string, name: string): Promise<void> {
    const { error } = await this.supabase.requireClient().from('tags').insert({ slug, name });
    if (error) throw error;
  }

  async listCmsContent(): Promise<ContentEntry[]> {
    const { data, error } = await this.supabase.requireClient().from('content_entries')
      .select('*').order('updated_at', { ascending: false });
    if (error) throw error;
    return data as ContentEntry[];
  }

  async saveDraft(draft: ContentDraft, id?: string): Promise<ContentEntry> {
    const client = this.supabase.requireClient();
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) throw userError ?? new Error('Sign in before saving content.');
    const payload = {
      ...draft,
      author_id: id ? undefined : userData.user.id,
      price_minor: draft.kind === 'book' ? draft.price_minor ?? null : null,
    };
    const result = id
      ? await client.from('content_entries').update(payload).eq('id', id).select().single()
      : await client.from('content_entries').insert(payload).select().single();
    if (result.error) throw result.error;
    return result.data as ContentEntry;
  }

  async transition(id: string, status: 'review' | 'approved' | 'published' | 'archived'): Promise<void> {
    const client = this.supabase.requireClient();
    const updates: Record<string, unknown> = { status };
    if (status === 'published') updates['published_at'] = new Date().toISOString();
    if (status === 'approved') {
      updates['approved_at'] = new Date().toISOString();
      const { data } = await client.auth.getUser();
      updates['approved_by'] = data.user?.id;
      updates['reviewed_at'] = new Date().toISOString();
      updates['reviewed_by'] = data.user?.id;
    }
    if (status === 'review') {
      updates['submitted_at'] = new Date().toISOString();
      const { data } = await client.auth.getUser();
      updates['submitted_by'] = data.user?.id;
    }
    const { error } = await client.from('content_entries').update(updates).eq('id', id);
    if (error) throw error;
  }

  async deleteDraft(id: string): Promise<void> {
    const { error } = await this.supabase.requireClient().from('content_entries').delete().eq('id', id);
    if (error) throw error;
  }

  async uploadMedia(file: File, privateProduct: boolean): Promise<CmsMedia> {
    const client = this.supabase.requireClient();
    const allowedTypes = privateProduct
      ? ['application/pdf']
      : ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    const maximumBytes = privateProduct ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!allowedTypes.includes(file.type) || file.size <= 0 || file.size > maximumBytes) {
      throw new Error(privateProduct
        ? 'Upload a non-empty PDF no larger than 50 MB.'
        : 'Upload a supported image no larger than 10 MB.');
    }
    const bucket = privateProduct ? 'digital-products' : 'health-media';
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const path = `${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await client.storage.from(bucket).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) throw uploadError;
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) throw userError ?? new Error('Sign in before uploading media.');
    try {
      const { data, error } = await client.from('media').insert({
        title: file.name,
        alt_text: null,
        bucket,
        object_path: path,
        mime_type: file.type,
        size_bytes: file.size,
        is_private: privateProduct,
        uploaded_by: userData.user.id,
      }).select().single();
      if (error) throw error;
      return data as CmsMedia;
    } catch (error) {
      const { error: cleanupError } = await client.storage.from(bucket).remove([path]);
      if (cleanupError) console.error('Unable to clean up uploaded file after media record failure:', cleanupError);
      throw error;
    }
  }

  async listMedia(): Promise<CmsMedia[]> {
    const { data, error } = await this.supabase.requireClient().from('media')
      .select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data as CmsMedia[];
  }

  async updateMedia(id: string, title: string, altText: string): Promise<void> {
    const { error } = await this.supabase.requireClient().from('media')
      .update({ title: title.trim(), alt_text: altText.trim() || null }).eq('id', id);
    if (error) throw error;
  }

  async listSubscribers(): Promise<NewsletterSubscriber[]> {
    const { data, error } = await this.supabase.requireClient().from('newsletter_subscribers')
      .select('id,email,status,consent_at,created_at').order('created_at', { ascending: false });
    if (error) throw error;
    return data as NewsletterSubscriber[];
  }

  async listBookOrders(): Promise<BookOrder[]> {
    const { data, error } = await this.supabase.requireClient().from('book_orders')
      .select('id,buyer_email,amount_minor,currency,paystack_reference,status,paid_at,created_at,content_entries(title)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(order => ({
      ...order,
      content_entries: Array.isArray(order.content_entries) ? order.content_entries[0] ?? null : order.content_entries,
    })) as BookOrder[];
  }

  async unsubscribeSubscriber(id: string): Promise<void> {
    const { error } = await this.supabase.requireClient().functions.invoke('newsletter-unsubscribe', {
      body: { id },
    });
    if (error) throw error;
  }

  publicMediaUrl(media: CmsMedia): string {
    if (media.is_private) return '';
    return this.supabase.requireClient().storage.from(media.bucket).getPublicUrl(media.object_path).data.publicUrl;
  }

  private async attachCoverUrls(entries: ContentEntry[]): Promise<ContentEntry[]> {
    const mediaIds = [...new Set(entries.map(entry => entry.cover_media_id).filter((id): id is string => Boolean(id)))];
    if (!mediaIds.length) return entries;
    const { data, error } = await this.supabase.requireClient().from('media')
      .select('id,bucket,object_path,alt_text,is_private')
      .in('id', mediaIds).eq('is_private', false);
    if (error) throw error;
    const mediaById = new Map((data ?? []).map(item => [item.id, item]));
    return entries.map(entry => {
      const media = entry.cover_media_id ? mediaById.get(entry.cover_media_id) : undefined;
      if (!media) return entry;
      const url = this.supabase.requireClient().storage.from(media.bucket).getPublicUrl(media.object_path).data.publicUrl;
      return { ...entry, cover_url: url, cover_alt: media.alt_text ?? entry.title };
    });
  }
}
