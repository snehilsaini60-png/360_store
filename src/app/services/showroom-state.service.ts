import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

/**
 * Shared state for the showroom component (e.g. current hotspot).
 * Used by app-menu to highlight the active hotspot in the menu list.
 */
@Injectable({ providedIn: 'root' })
export class ShowroomStateService {
  /** Current hotspot key (e.g. 'Hotspot01', 'Hotspot02'). */
  readonly currentHotspot = signal<string>('');

  /** Emits when a hotspot should be navigated to (menu click, etc.) – no URL change. */
  readonly navigateToHotspot$ = new Subject<string>();

  /** Pending hotspot when navigating from another route (e.g. customization). */
  private pendingHotspot: string | null = null;

  /** Request navigation to a hotspot without changing the URL. */
  requestHotspot(hotspot: string): void {
    this.navigateToHotspot$.next(hotspot);
  }

  /** Set hotspot to show when showroom loads (e.g. from customization page). */
  setPendingHotspot(hotspot: string): void {
    this.pendingHotspot = hotspot;
  }

  /** Get and clear pending hotspot for initial load. */
  getPendingHotspot(): string | null {
    const value = this.pendingHotspot;
    this.pendingHotspot = null;
    return value;
  }
}
