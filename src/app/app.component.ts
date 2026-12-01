import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from 'primeng/toast';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { PageLoaderComponent } from './shared/components/page-loader/page-loader.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toast, ConfirmDialog, PageLoaderComponent],
  template: `
    <a class="skip-link" href="#main">Skip to content</a>
    <app-page-loader />
    <p-toast />
    <p-confirmdialog header="Please confirm" [blockScroll]="true" />
    <router-outlet />
  `
})
export class AppComponent {
  constructor() {
    // PrimeNG locks scrolling by adding .p-overflow-hidden to <body>, but this site
    // scrolls on <html>. Mirror the lock onto <html> (CSS :has does the same in
    // modern browsers; this covers older ones).
    if (typeof MutationObserver !== 'undefined') {
      const body = document.body;
      const sync = () => document.documentElement.classList.toggle('lvj-dialog-lock', body.classList.contains('p-overflow-hidden'));
      new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['class'] });
    }
  }
}
