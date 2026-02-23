import { Component, inject, signal, HostListener, OnInit, OnDestroy } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { ShowroomStateService } from '../../services/showroom-state.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  templateUrl: './app-menu.html',
  styleUrl: './app-menu.scss'
})
export class AppMenuComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  protected readonly showroomState = inject(ShowroomStateService);

  protected menuOpen = signal(false);
  protected showMenu = signal(true);

  protected readonly hotspotItems = [
    { id: 'Hotspot01', label: 'Hotspot 1' },
    { id: 'Hotspot02', label: 'Hotspot 2' },
    { id: 'Hotspot03', label: 'Hotspot 3' },
    { id: 'Hotspot04', label: 'Hotspot 4' }
  ];

  private navSub = this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd)
  ).subscribe(() => {
    this.updateShowMenu();
  });

  ngOnInit(): void {
    this.updateShowMenu();
  }

  /** Show menu only on showroom page, not on login or customization. */
  private updateShowMenu(): void {
    const normalizedPath = this.router.url.split('?')[0].split('#')[0];
    const isShowroom = normalizedPath === '/' || normalizedPath === '';
    this.showMenu.set(isShowroom);
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
  }

  protected navigateToHotspot(hotspot: string): void {
    this.menuOpen.set(false);
    this.showroomState.requestHotspot(hotspot);
  }

  protected onLogout(): void {
    this.menuOpen.set(false);
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    this.router.navigate(['/login']);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.menuOpen() && !(event.target as Element).closest('.app-menu')) {
      this.menuOpen.set(false);
    }
  }
}
