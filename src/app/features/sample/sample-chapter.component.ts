import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOOK_PRICE_KOBO, formatNaira, GIVE_ONE_MESSAGE } from '../../core/config/book-pricing';
import { SAMPLE_CHAPTER, SAMPLE_CHAPTER_LABEL, SAMPLE_CHAPTER_TITLE } from './chapter-four.content';

/**
 * /sample: Chapter Four, free to read, no email needed. The text is the book's own (see chapter-four.content.ts).
 * The tab title stays neutral ("Free sample chapter | MarvicSpringville") because titles show in browser history.
 */
@Component({
  selector: 'app-sample-chapter',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './sample-chapter.component.html',
  styleUrl: './sample-chapter.component.scss',
})
export class SampleChapterComponent {
  readonly label = SAMPLE_CHAPTER_LABEL;
  readonly title = SAMPLE_CHAPTER_TITLE;
  readonly blocks = SAMPLE_CHAPTER;
  readonly bookPrice = formatNaira(BOOK_PRICE_KOBO);
  readonly giveOneMessage = GIVE_ONE_MESSAGE;
}
