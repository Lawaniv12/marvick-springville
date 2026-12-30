import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * /privacy: describes exactly what the site collects and does. Update it whenever that changes.
 * Do not add claims the code does not back up (for example about bank statements).
 */
@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './privacy.component.html',
  styleUrl: '../give-one/give-one-page.scss',
})
export class PrivacyComponent {
  readonly updated = '29 December 2026';
}
