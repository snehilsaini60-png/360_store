import { Injectable } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

@Injectable({
  providedIn: 'root'
})
export class OfflineService {
  private readonly CACHE_NAME = '360-viewer-cache-v1';
  private readonly imageQuality: '4K' | '8K';
  private readonly RESOURCES_TO_CACHE: string[];

  constructor(private swUpdate: SwUpdate) {
    // Detect device capability and set image quality
    this.imageQuality = this.isOldIOSDevice() ? '4K' : '8K';
    
    // Set resources to cache based on device quality
    this.RESOURCES_TO_CACHE = [
      `/images/Hotspot-01-${this.imageQuality}.mp4`,
      `/images/Hotspot-02-${this.imageQuality}.jpg`,
      `/images/Hotspot-03-${this.imageQuality}.jpg`,
      `/images/Hotspot-04-${this.imageQuality}.mp4`,
      '/images/tp.png',
      '/images/customtp.png',
      '/images/navigation.png'
    ];
    
    this.checkForUpdates();
  }

  /**
   * Detect if the device is an old iOS device that should use 4K images
   * Returns true for iOS devices older than iOS 15 or devices with limited GPU
   */
  private isOldIOSDevice(): boolean {
    const userAgent = navigator.userAgent || navigator.vendor;
    
    // Check if it's an iOS device
    const isIOS = /iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream;
    
    if (!isIOS) {
      return false;
    }
    
    // Extract iOS version
    const match = userAgent.match(/OS (\d+)_(\d+)_?(\d+)?/);
    if (match) {
      const majorVersion = parseInt(match[1], 10);
      // Consider iOS 14 and below as old devices
      if (majorVersion <= 14) {
        return true;
      }
    }
    
    // Check for older device models based on screen resolution
    const screenWidth = window.screen.width * (window.devicePixelRatio || 1);
    const screenHeight = window.screen.height * (window.devicePixelRatio || 1);
    
    // Devices with lower resolution should use 4K
    if (screenWidth < 1125 || screenHeight < 2436) {
      return true;
    }
    
    // Check available memory if possible
    const memory = (performance as any).memory;
    if (memory && memory.jsHeapSizeLimit) {
      // Devices with less than 2GB RAM should use 4K
      const estimatedRAMGB = memory.jsHeapSizeLimit / (1024 * 1024 * 1024);
      if (estimatedRAMGB < 2) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Check if service worker is available
   */
  isServiceWorkerSupported(): boolean {
    return 'serviceWorker' in navigator;
  }

  /**
   * Cache all panorama resources for offline use
   */
  async cacheAllResources(): Promise<void> {
    if (!this.isServiceWorkerSupported()) {
      return;
    }

    try {
      const cache = await caches.open(this.CACHE_NAME);
      
      
      // Cache resources one by one to track progress
      let cached = 0;
      for (const resource of this.RESOURCES_TO_CACHE) {
        try {
          await cache.add(resource);
          cached++;
        } catch {
          // Ignored - continue caching other resources
        }
      }
      
    } catch {
      // Ignored - caching is best-effort
    }
  }

  /**
   * Check if resource is cached
   */
  async isResourceCached(url: string): Promise<boolean> {
    if (!this.isServiceWorkerSupported()) return false;

    try {
      const cache = await caches.open(this.CACHE_NAME);
      const response = await cache.match(url);
      return !!response;
    } catch {
      return false;
    }
  }

  /**
   * Get cache status for all resources
   */
  async getCacheStatus(): Promise<{ total: number; cached: number; percentage: number }> {
    if (!this.isServiceWorkerSupported()) {
      return { total: 0, cached: 0, percentage: 0 };
    }

    const total = this.RESOURCES_TO_CACHE.length;
    let cached = 0;

    for (const resource of this.RESOURCES_TO_CACHE) {
      if (await this.isResourceCached(resource)) {
        cached++;
      }
    }

    const percentage = Math.round((cached / total) * 100);
    return { total, cached, percentage };
  }

  /**
   * Clear all cached resources
   */
  async clearCache(): Promise<void> {
    if (!this.isServiceWorkerSupported()) return;

    try {
      await caches.delete(this.CACHE_NAME);
    } catch {
      // Ignored - clearing cache is best-effort
    }
  }

  /**
   * Check for service worker updates
   */
  private checkForUpdates(): void {
    if (!this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates.subscribe(event => {
      if (event.type === 'VERSION_READY') {
        window.location.reload();
      }
    });

    // Check for updates every 6 hours
    setInterval(() => {
      this.swUpdate.checkForUpdate();
    }, 6 * 60 * 60 * 1000);
  }

  /**
   * Get online/offline status
   */
  isOnline(): boolean {
    return navigator.onLine;
  }

  /**
   * Listen to online/offline events
   */
  onNetworkStatusChange(callback: (isOnline: boolean) => void): void {
    window.addEventListener('online', () => callback(true));
    window.addEventListener('offline', () => callback(false));
  }
}
