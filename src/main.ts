import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => {
    console.error(err);
    // Don't leave visitors watching a loader forever if the app fails to start.
    const message = document.querySelector('#app-loader .l-msg');
    if (message) message.textContent = 'Something went wrong while loading. Please refresh the page.';
    document.querySelector('#app-loader .l-bar')?.remove();
  });
