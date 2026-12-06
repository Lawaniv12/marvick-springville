import { DatePipe } from '@angular/common';
import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  NewsletterCampaign,
  NewsletterService,
  NewsletterSubscriber,
  SubscriberStatus,
} from '../../core/services/newsletter.service';
import { renderNewsletterPreview } from '../../core/utils/newsletter-format';

export type StudioTab = 'compose' | 'subscribers' | 'campaigns';

interface StarterTemplate {
  id: string;
  label: string;
  subject: string;
  previewText: string;
  body: string;
}

const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'weekly',
    label: 'Weekly Health Reflection',
    subject: 'One quiet truth for your week',
    previewText: 'Replacing fear with clarity—from Dr. Maryann Lawani.',
    body: `Hello friend,

## Why clear facts matter

When a diagnosis feels overwhelming, the loudest voice in the room is often fear—or someone else's misconception. Taking one steady step toward accurate information changes what feels possible.

> Knowledge can replace fear, compassion can overcome prejudice, and informed communities can help save lives.

- Pause and write down the questions you want answered at your next appointment.
- Separate proven medical facts from stigma or rumors.
- Lean on people and resources that protect your dignity.

If you haven't read Beyond The Diagnosis yet, you can grab the digital edition anytime on MarvicSpringville.`,
  },
  {
    id: 'book-update',
    label: 'Book & Audiobook Update',
    subject: 'Update from Beyond The Diagnosis',
    previewText: 'Thank you for joining the MarvicSpringville reader community.',
    body: `Hello friend,

Thank you for joining the Beyond The Diagnosis community. Whether you picked up the ebook or signed up for audiobook updates, I’m grateful you are here.

## What we are working on next

- Finalizing the audiobook edition so you can listen privately on the go.
- Sharing plain-language reflections on HIV prevention, U=U, and stigma.
- Gathering questions from readers for upcoming guides.

Reply to share what topics would help you or someone you care about most.`,
  },
];

@Component({
  selector: 'app-newsletter-studio',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './newsletter-studio.component.html',
  styleUrl: './newsletter-studio.component.scss',
})
export class NewsletterStudioComponent implements OnInit {
  readonly newsletter = inject(NewsletterService);
  private readonly router = inject(Router);

  readonly activeTab = signal<StudioTab>('compose');
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly statusBanner = signal<{ tone: 'success' | 'error'; text: string } | null>(null);

  readonly subscribers = signal<NewsletterSubscriber[]>([]);
  readonly campaigns = signal<NewsletterCampaign[]>([]);

  // Composer state
  readonly editingCampaignId = signal<string | null>(null);
  subject = '';
  previewText = '';
  testEmail = '';

  // Backed by signals so computed() previews/filters update as the user types.
  private readonly bodyText = signal('');
  get body(): string { return this.bodyText(); }
  set body(value: string) { this.bodyText.set(value ?? ''); }

  private readonly searchText = signal('');
  get searchQuery(): string { return this.searchText(); }
  set searchQuery(value: string) { this.searchText.set(value ?? ''); }
  readonly savingDraft = signal(false);
  readonly sendingTest = signal(false);
  readonly sendingCampaign = signal(false);
  readonly confirmSendOpen = signal(false);

  // Subscribers filters & add form
  readonly statusFilter = signal<'all' | SubscriberStatus>('all');
  newSubscriberEmail = '';
  readonly addingSubscriber = signal(false);

  readonly templates = STARTER_TEMPLATES;

  readonly activeSubscribers = computed(() =>
    this.subscribers().filter(sub => sub.status === 'active'),
  );
  readonly unsubscribedCount = computed(() =>
    this.subscribers().filter(sub => sub.status === 'unsubscribed').length,
  );
  readonly sentCampaignsCount = computed(() =>
    this.campaigns().filter(c => c.status === 'sent').length,
  );
  readonly draftCampaignsCount = computed(() =>
    this.campaigns().filter(c => c.status === 'draft').length,
  );

  readonly filteredSubscribers = computed(() => {
    const query = this.searchQuery.trim().toLowerCase();
    const filter = this.statusFilter();
    return this.subscribers().filter(sub => {
      if (filter !== 'all' && sub.status !== filter) return false;
      if (query && !sub.email.toLowerCase().includes(query) && !sub.source.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  });

  readonly previewHtml = computed(() => renderNewsletterPreview(this.body));
  readonly hasPreview = computed(() => this.body.trim().length > 0);
  readonly uploadingImage = signal(false);

  /** Wraps the selected text in the body (or inserts a placeholder) with markdown-style markers. */
  wrapSelection(textarea: HTMLTextAreaElement, before: string, after: string, placeholder: string): void {
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selected = value.slice(start, end) || placeholder;
    this.body = value.slice(0, start) + before + selected + after + value.slice(end);
    this.restoreCursor(textarea, start + before.length, start + before.length + selected.length);
  }

  insertLink(textarea: HTMLTextAreaElement): void {
    const input = window.prompt('Paste the web address for this link (e.g. https://www.marvicspringville.com):', 'https://');
    if (!input) return;
    let url = input.trim();
    if (!/^(https?:\/\/|mailto:)/i.test(url)) url = `https://${url}`;
    if (!/^(https?:\/\/[^\s]+\.[^\s]+|mailto:[^\s]+@[^\s]+)$/i.test(url)) {
      this.statusBanner.set({ tone: 'error', text: 'That doesn’t look like a valid web address.' });
      return;
    }
    this.wrapSelection(textarea, '[', `](${url})`, 'link text');
  }

  async insertImage(textarea: HTMLTextAreaElement, fileInput: HTMLInputElement): Promise<void> {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;

    const cursor = textarea.selectionStart;
    this.uploadingImage.set(true);
    this.statusBanner.set(null);
    try {
      const url = await this.newsletter.uploadNewsletterImage(file);
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[[\]()]/g, '').replace(/[-_]+/g, ' ').trim() || 'Image';
      const value = this.body;
      const beforeText = value.slice(0, cursor).replace(/\s*$/, '');
      const afterText = value.slice(cursor).replace(/^\s*/, '');
      const snippet = `![${alt}](${url})`;
      this.body = [beforeText, snippet, afterText].filter(Boolean).join('\n\n');
      const pos = (beforeText ? beforeText.length + 2 : 0) + snippet.length;
      this.restoreCursor(textarea, pos, pos);
    } catch (err) {
      this.statusBanner.set({ tone: 'error', text: err instanceof Error ? err.message : 'Image upload failed.' });
    } finally {
      this.uploadingImage.set(false);
    }
  }

  private restoreCursor(textarea: HTMLTextAreaElement, start: number, end: number): void {
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start, end);
    });
  }

  ngOnInit(): void {
    if (!this.newsletter.isAuthenticated()) {
      void this.router.navigateByUrl('/account');
      return;
    }
    this.testEmail = this.newsletter.userEmail();
    void this.loadAll();
  }

  async loadAll(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const [subs, camps] = await Promise.all([
        this.newsletter.listSubscribers(),
        this.newsletter.listCampaigns(),
      ]);
      this.subscribers.set(subs);
      this.campaigns.set(camps);
    } catch (err) {
      this.loadError.set(
        err instanceof Error ? err.message : 'Unable to load studio data.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  setTab(tab: StudioTab): void {
    this.activeTab.set(tab);
    this.statusBanner.set(null);
  }

  applyTemplate(template: StarterTemplate): void {
    this.editingCampaignId.set(null);
    this.subject = template.subject;
    this.previewText = template.previewText;
    this.body = template.body;
    this.statusBanner.set({ tone: 'success', text: `Loaded "${template.label}" template.` });
  }

  clearComposer(): void {
    this.editingCampaignId.set(null);
    this.subject = '';
    this.previewText = '';
    this.body = '';
    this.statusBanner.set(null);
  }

  async saveDraft(): Promise<NewsletterCampaign | null> {
    if (!this.subject.trim() || !this.body.trim()) {
      this.statusBanner.set({ tone: 'error', text: 'Enter both a subject and newsletter body before saving.' });
      return null;
    }
    this.savingDraft.set(true);
    this.statusBanner.set(null);
    try {
      const saved = await this.newsletter.saveCampaignDraft({
        id: this.editingCampaignId(),
        subject: this.subject,
        preview_text: this.previewText,
        body: this.body,
      });
      this.editingCampaignId.set(saved.id);
      this.campaigns.update(list => {
        const exists = list.some(item => item.id === saved.id);
        return exists ? list.map(item => (item.id === saved.id ? saved : item)) : [saved, ...list];
      });
      this.statusBanner.set({ tone: 'success', text: 'Draft saved to Supabase.' });
      return saved;
    } catch (err) {
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not save draft.',
      });
      return null;
    } finally {
      this.savingDraft.set(false);
    }
  }

  async sendTest(): Promise<void> {
    if (!this.subject.trim() || !this.body.trim()) {
      this.statusBanner.set({ tone: 'error', text: 'Enter a subject and body before sending a test email.' });
      return;
    }
    const target = this.testEmail.trim() || this.newsletter.userEmail();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      this.statusBanner.set({ tone: 'error', text: 'Enter a valid test recipient email address.' });
      return;
    }

    this.sendingTest.set(true);
    this.statusBanner.set(null);
    try {
      const res = await this.newsletter.sendNewsletter({
        mode: 'test',
        campaignId: this.editingCampaignId(),
        subject: this.subject.trim(),
        previewText: this.previewText.trim(),
        body: this.body.trim(),
        testEmail: target,
      });
      this.statusBanner.set({
        tone: 'success',
        text: `Test email sent to ${res.to ?? target} from MarvicSpringville.`,
      });
    } catch (err) {
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to send test email.',
      });
    } finally {
      this.sendingTest.set(false);
    }
  }

  openSendConfirm(): void {
    if (!this.subject.trim() || !this.body.trim()) {
      this.statusBanner.set({ tone: 'error', text: 'Enter a subject and body before sending.' });
      return;
    }
    if (this.activeSubscribers().length === 0) {
      this.statusBanner.set({ tone: 'error', text: 'You have 0 active subscribers right now.' });
      return;
    }
    this.confirmSendOpen.set(true);
  }

  async confirmAndSendCampaign(): Promise<void> {
    if (this.sendingCampaign()) return;
    this.sendingCampaign.set(true);
    this.statusBanner.set(null);

    try {
      const saved = await this.saveDraft();
      const campaignId = saved?.id ?? this.editingCampaignId();

      const res = await this.newsletter.sendNewsletter({
        mode: 'campaign',
        campaignId,
        subject: this.subject.trim(),
        previewText: this.previewText.trim(),
        body: this.body.trim(),
      });

      this.confirmSendOpen.set(false);
      await this.loadAll();
      this.editingCampaignId.set(null);
      this.statusBanner.set({
        tone: 'success',
        text: `Newsletter sent to ${res.recipientCount} active subscriber${res.recipientCount === 1 ? '' : 's'} as MarvicSpringville.`,
      });
    } catch (err) {
      this.confirmSendOpen.set(false);
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Campaign send failed.',
      });
    } finally {
      this.sendingCampaign.set(false);
    }
  }

  async addManualSubscriber(): Promise<void> {
    const email = this.newSubscriberEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.statusBanner.set({ tone: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    this.addingSubscriber.set(true);
    this.statusBanner.set(null);
    try {
      const row = await this.newsletter.addSubscriber(email, 'manual');
      this.subscribers.update(list => {
        const exists = list.some(item => item.id === row.id);
        return exists ? list.map(item => (item.id === row.id ? row : item)) : [row, ...list];
      });
      this.newSubscriberEmail = '';
      this.statusBanner.set({ tone: 'success', text: `Added ${row.email} to active subscribers.` });
    } catch (err) {
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not add subscriber.',
      });
    } finally {
      this.addingSubscriber.set(false);
    }
  }

  async toggleSubscriberStatus(sub: NewsletterSubscriber): Promise<void> {
    const nextStatus: SubscriberStatus = sub.status === 'active' ? 'unsubscribed' : 'active';
    try {
      const updated = await this.newsletter.updateSubscriberStatus(sub.id, nextStatus);
      this.subscribers.update(list => list.map(item => (item.id === sub.id ? updated : item)));
    } catch (err) {
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not update subscriber.',
      });
    }
  }

  async removeSubscriber(sub: NewsletterSubscriber): Promise<void> {
    try {
      await this.newsletter.deleteSubscriber(sub.id);
      this.subscribers.update(list => list.filter(item => item.id !== sub.id));
    } catch (err) {
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not remove subscriber.',
      });
    }
  }

  exportSubscribersCsv(): void {
    const rows = this.filteredSubscribers();
    if (!rows.length || typeof document === 'undefined') return;
    const header = 'email,status,source,consent_at';
    const lines = rows.map(r =>
      `"${r.email.replace(/"/g, '""')}","${r.status}","${r.source}","${r.consent_at}"`,
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `marvick-springville-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  loadCampaignIntoEditor(campaign: NewsletterCampaign, duplicate = false): void {
    this.editingCampaignId.set(duplicate || campaign.status === 'sent' ? null : campaign.id);
    this.subject = campaign.subject;
    this.previewText = campaign.preview_text;
    this.body = campaign.body;
    this.activeTab.set('compose');
    this.statusBanner.set({
      tone: 'success',
      text: duplicate || campaign.status === 'sent'
        ? 'Loaded copy into editor as a new draft.'
        : 'Loaded draft into editor.',
    });
  }

  async deleteCampaign(campaign: NewsletterCampaign): Promise<void> {
    try {
      await this.newsletter.deleteCampaign(campaign.id);
      this.campaigns.update(list => list.filter(item => item.id !== campaign.id));
      if (this.editingCampaignId() === campaign.id) {
        this.editingCampaignId.set(null);
      }
    } catch (err) {
      this.statusBanner.set({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not delete campaign.',
      });
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirmSendOpen()) {
      this.confirmSendOpen.set(false);
    }
  }

  async signOut(): Promise<void> {
    await this.newsletter.signOut();
    await this.router.navigateByUrl('/account');
  }
}
