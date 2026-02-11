import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private activeRequests = signal<number>(0);
  private glbLoading = signal<boolean>(false);
  
  // Exposed signal for components to read
  public readonly isLoading = signal<boolean>(false);

  show(): void {
    this.activeRequests.update(count => count + 1);
    this.updateLoadingState();
  }

  hide(): void {
    this.activeRequests.update(count => Math.max(0, count - 1));
    this.updateLoadingState();
  }

  setGlbLoading(loading: boolean): void {
    this.glbLoading.set(loading);
    this.updateLoadingState();
  }

  private updateLoadingState(): void {
    this.isLoading.set(this.activeRequests() > 0 || this.glbLoading());
  }
}
