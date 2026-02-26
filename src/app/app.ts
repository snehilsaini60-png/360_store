import { Component, signal, inject, OnInit, OnDestroy } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { environment } from '../environments/environment';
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
export class App implements OnInit, OnDestroy {
  protected readonly title = signal<string>(environment.siteName || '360-viewer');
  protected readonly loadingService = inject(LoadingService);
  private readonly router = inject(Router);
  protected readonly loadingProgress = signal<number>(0);
  private progressInterval: any;

  ngOnInit(): void {
    this.startProgressAnimation();
  }

  ngOnDestroy(): void {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
    }
  }

  private startProgressAnimation(): void {
    let progress = 0;
    let finishing = false;

    this.progressInterval = setInterval(() => {
      if (this.loadingService.isLoading()) {
        progress += 2;
        if (progress > 95) {
          progress = 95;
        }
        this.loadingProgress.set(Math.round(progress));
        finishing = false;
      } else {
        if (!finishing && progress < 100) {
          finishing = true;
          progress = 100;
          this.loadingProgress.set(progress);
          setTimeout(() => {
            progress = 0;
            this.loadingProgress.set(0);
            finishing = false;
          }, 400);
        }
      }
    }, 100);
  }

  protected readonly isOnLoginRoute = toSignal(
    this.router.events.pipe(
      startWith(null),
      map(() => this.router.url === '/login' || this.router.url.startsWith('/login'))
    ),
    { initialValue: this.router.url === '/login' || this.router.url.startsWith('/login') }
  );
}
