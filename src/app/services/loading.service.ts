import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private activeRequests = signal<number>(0);
  private activeTasks = signal<number>(0);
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

  startTask(): void {
    this.activeTasks.update(count => count + 1);
    this.updateLoadingState();
  }

  endTask(): void {
    this.activeTasks.update(count => Math.max(0, count - 1));
    this.updateLoadingState();
  }

  async trackPromise<T>(promise: Promise<T>): Promise<T> {
    this.startTask();
    try {
      return await promise;
    } finally {
      this.endTask();
    }
  }

  setGlbLoading(loading: boolean): void {
    this.glbLoading.set(loading);
    this.updateLoadingState();
  }

  private updateLoadingState(): void {
    this.isLoading.set(this.activeRequests() > 0 || this.activeTasks() > 0 || this.glbLoading());
  }
}
