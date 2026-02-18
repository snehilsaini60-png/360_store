import { Component, signal, inject } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, startWith } from 'rxjs/operators';
import { LoadingService } from './services/loading.service';
import { AppMenuComponent } from './components/app-menu/app-menu';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AppMenuComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('360-viewer');
  protected readonly loadingService = inject(LoadingService);
  private readonly router = inject(Router);

  protected readonly isOnLoginRoute = toSignal(
    this.router.events.pipe(
      startWith(null),
      map(() => this.router.url === '/login' || this.router.url.startsWith('/login'))
    ),
    { initialValue: this.router.url === '/login' || this.router.url.startsWith('/login') }
  );
}
