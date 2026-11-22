import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ContentDataService } from '../../core/services/content-data.service';
import { BookOrder, CmsMedia, ContentCategory, ContentDraft, ContentEntry, ContentKind, NewsletterSubscriber, ContentTag } from '../../core/models/cms.model';

type AdminTab = 'content' | 'media' | 'categories' | 'newsletter' | 'orders';

@Component({
  selector: 'app-cms-admin',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './cms-admin.component.html',
  styleUrl: './cms-admin.component.scss',
})
export class CmsAdminComponent implements OnInit {
  private readonly contentService = inject(ContentDataService);
  readonly auth = inject(AuthService);
  readonly tab = signal<AdminTab>('content');
  readonly entries = signal<ContentEntry[]>([]);
  readonly categories = signal<ContentCategory[]>([]);
  readonly media = signal<CmsMedia[]>([]);
  readonly subscribers = signal<NewsletterSubscriber[]>([]);
  readonly orders = signal<BookOrder[]>([]);
  readonly tags = signal<ContentTag[]>([]);
  readonly selectedTagIds = signal<string[]>([]);
  readonly selected = signal<ContentEntry | null>(null);
  readonly notice = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly productMediaId = signal('');
  readonly coverMediaId = signal('');
  readonly entryKinds: ContentKind[] = ['article', 'story', 'action_plan', 'resource', 'book'];
  draft: ContentDraft = this.emptyDraft();
  categoryKind: 'topic' | 'situation' = 'topic';
  categoryName = '';
  categorySlug = '';
  categoryDescription = '';
  tagName = '';
  tagSlug = '';
  mediaTitle = '';

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    this.error.set('');
    try {
      const [entries, categories, media, tags] = await Promise.all([
        this.contentService.listCmsContent(),
        this.contentService.listCmsCategories(),
        this.contentService.listMedia(),
        this.contentService.listTags(),
      ]);
      this.entries.set(entries);
      this.categories.set(categories);
      this.media.set(media);
      this.tags.set(tags);
      if (this.tab() === 'newsletter') this.subscribers.set(await this.contentService.listSubscribers());
      if (this.tab() === 'orders' && this.auth.role() === 'admin') this.orders.set(await this.contentService.listBookOrders());
    } catch (error) {
      console.error('CMS data load failed:', error);
      this.error.set(this.errorMessage(error));
    }
  }

  async selectEntry(entry: ContentEntry): Promise<void> {
    this.selected.set(entry);
    this.productMediaId.set(entry.product_media_id ?? '');
    this.coverMediaId.set(entry.cover_media_id ?? '');
    try {
      this.selectedTagIds.set(await this.contentService.listEntryTagIds(entry.id));
    } catch (error) {
      console.error('Unable to load content tags:', error);
      this.error.set(this.errorMessage(error));
    }
    this.draft = {
      kind: entry.kind,
      slug: entry.slug,
      title: entry.title,
      excerpt: entry.excerpt,
      body: entry.body ?? { blocks: [] },
      status: entry.status,
      price_minor: entry.price_minor,
      category_id: entry.category_id,
      cover_media_id: entry.cover_media_id,
      product_media_id: entry.product_media_id,
      sources: entry.sources ?? [],
      medical_review_note: entry.medical_review_note,
    };
  }

  newEntry(): void {
    this.selected.set(null);
    this.productMediaId.set('');
    this.coverMediaId.set('');
    this.draft = this.emptyDraft();
  }

  get bodyText(): string {
    return this.draft.body.blocks.map(block => block.text).join('\n\n');
  }

  set bodyText(value: string) {
    this.draft.body = { blocks: value.split(/\n{2,}/).map(text => text.trim()).filter(Boolean).map(text => ({ type: 'paragraph' as const, text })) };
  }

  async save(): Promise<void> {
    await this.run(async () => {
      const draft = { ...this.draft, product_media_id: this.productMediaId() || null, cover_media_id: this.coverMediaId() || null };
      if (draft.kind === 'book' && (!draft.product_media_id || !draft.price_minor)) {
        throw new Error('A book needs a private PDF and a price in minor currency units before it can be saved.');
      }
      if (draft.kind !== 'story' && draft.status === 'published' && !draft.sources.length) {
        throw new Error('Add at least one evidence source before publishing this content.');
      }
      if (draft.sources.some(source => {
        try { const url = new URL(source); return url.protocol !== 'https:' && url.protocol !== 'http:'; }
        catch { return true; }
      })) throw new Error('Evidence sources must be valid HTTP or HTTPS URLs.');
      const saved = await this.contentService.saveDraft(draft, this.selected()?.id);
      await this.contentService.replaceEntryTags(saved.id, this.selectedTagIds());
      this.selected.set(saved);
      this.draft = { ...draft, status: saved.status };
      this.notice.set('Content saved.');
      await this.reload();
    });
  }

  async transition(status: 'review' | 'approved' | 'published' | 'archived'): Promise<void> {
    const entry = this.selected();
    if (!entry) return;
    await this.run(async () => {
      await this.contentService.transition(entry.id, status);
      this.notice.set(`Content moved to ${status}.`);
      await this.reload();
      const refreshed = this.entries().find(item => item.id === entry.id);
      if (refreshed) await this.selectEntry(refreshed);
    });
  }

  async deleteSelected(): Promise<void> {
    const entry = this.selected();
    if (!entry || !window.confirm(`Delete "${entry.title}"? This cannot be undone.`)) return;
    await this.run(async () => {
      await this.contentService.deleteDraft(entry.id);
      this.notice.set('Content deleted.');
      this.newEntry();
      await this.reload();
    });
  }

  async upload(file: File | undefined, privateProduct: boolean): Promise<void> {
    if (!file) return;
    await this.run(async () => {
      const uploaded = await this.contentService.uploadMedia(file, privateProduct);
      this.mediaTitle = uploaded.title;
      if (privateProduct) this.productMediaId.set(uploaded.id);
      else this.coverMediaId.set(uploaded.id);
      this.notice.set(privateProduct ? 'Private product file uploaded.' : 'Media uploaded.');
      await this.reload();
    });
  }

  async saveMedia(item: CmsMedia): Promise<void> {
    await this.run(async () => {
      await this.contentService.updateMedia(item.id, item.title, item.alt_text ?? '');
      this.notice.set('Media details updated.');
      await this.reload();
    });
  }

  async createCategory(): Promise<void> {
    await this.run(async () => {
      await this.contentService.createCategory({
        kind: this.categoryKind,
        slug: this.categorySlug.trim(),
        name: this.categoryName.trim(),
        description: this.categoryDescription.trim() || null,
      });
      this.categoryName = this.categorySlug = this.categoryDescription = '';
      this.notice.set('Category created.');
      await this.reload();
    });
  }

  async createTag(): Promise<void> {
    await this.run(async () => {
      await this.contentService.createTag(this.tagSlug.trim(), this.tagName.trim());
      this.tagName = this.tagSlug = '';
      this.notice.set('Tag created.');
    });
  }

  async unsubscribeSubscriber(id: string): Promise<void> {
    await this.run(async () => {
      await this.contentService.unsubscribeSubscriber(id);
      this.notice.set('Subscriber has been unsubscribed.');
      this.subscribers.set(await this.contentService.listSubscribers());
    });
  }

  exportSubscribers(): void {
    const rows = [
      ['email', 'status', 'consent_at'],
      ...this.subscribers().map(item => [item.email, item.status, item.consent_at]),
    ];
    const csv = rows.map(row => row.map(value => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'marvickspringville-subscribers.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async changeTab(tab: AdminTab): Promise<void> {
    this.tab.set(tab);
    if (tab === 'newsletter') {
      await this.run(async () => this.subscribers.set(await this.contentService.listSubscribers()));
    }
    if (tab === 'orders' && this.auth.role() === 'admin') {
      await this.run(async () => this.orders.set(await this.contentService.listBookOrders()));
    }
  }

  canTransition(status: ContentEntry['status']): boolean {
    const role = this.auth.role();
    return (status === 'review' && (role === 'admin' || role === 'editor')) ||
      (status === 'approved' && (role === 'admin' || role === 'reviewer')) ||
      (status === 'published' && role === 'admin') ||
      (status === 'archived' && role === 'admin');
  }

  toggleTag(id: string, checked: boolean): void {
    this.selectedTagIds.update(current => checked
      ? [...new Set([...current, id])]
      : current.filter(tagId => tagId !== id));
  }

  private emptyDraft(): ContentDraft {
    return { kind: 'article', slug: '', title: '', excerpt: '', body: { blocks: [] }, status: 'draft', sources: [] };
  }

  get sourcesText(): string {
    return this.draft.sources.join('\n');
  }

  set sourcesText(value: string) {
    this.draft.sources = value.split(/\r?\n/).map(source => source.trim()).filter(Boolean);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } catch (error) {
      console.error('CMS operation failed:', error);
      this.error.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'The requested operation failed. Please try again.';
  }
}
