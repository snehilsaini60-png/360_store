import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OfflineService } from '../../services/offline.service';

@Component({
  selector: 'app-offline-indicator',
  standalone: true,
  imports: [CommonModule],
  template: `  `,
  styles: []
})
export class OfflineIndicatorComponent implements OnInit {
  private readonly offlineService = inject(OfflineService);
  
  protected isOnline = signal(true);
  protected isCaching = signal(false);
  protected cacheProgress = signal(0);

  ngOnInit(): void {
    this.isOnline.set(this.offlineService.isOnline());

    // Monitor network status
    this.offlineService.onNetworkStatusChange((online) => {
      this.isOnline.set(online);
    });

    // Start caching and monitor progress
    this.startCaching();
  }

  private async startCaching(): Promise<void> {
    this.isCaching.set(true);
    
    await this.offlineService.cacheAllResources();
    
    // Update progress
    const checkProgress = setInterval(async () => {
      const status = await this.offlineService.getCacheStatus();
      this.cacheProgress.set(status.percentage);
      
      if (status.percentage === 100) {
        this.isCaching.set(false);
        clearInterval(checkProgress);
      }
    }, 500);
  }
}
