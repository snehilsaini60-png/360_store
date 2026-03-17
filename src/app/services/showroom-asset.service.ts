import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { IndexedDBService } from './indexdb.service';
import { LoadingService } from './loading.service';
import { OfflineService } from './offline.service';

/**
 * Service to preload all assets required for the 3D showroom.
 * Used during login splash flow to ensure assets are ready before transitioning.
 */
@Injectable({ providedIn: 'root' })
export class ShowroomAssetService {
  private readonly imgBase = environment.panoramaImageBasePath || '/';
  private readonly indexedDb = inject(IndexedDBService);
  private readonly loadingService = inject(LoadingService);
  private readonly offlineService = inject(OfflineService);
  private preloaded = false;

  /**
   * Returns true if assets have already been preloaded (e.g. from login flow).
   */
  isPreloaded(): boolean {
    return this.preloaded;
  }

  /**
   * Preload all showroom assets: hotspot images/videos, UI images, infospot images.
   * Resolves when all assets are loaded. Safe to call multiple times.
   */
  async preloadAll(imageQuality: '4K' | '8K' = '8K'): Promise<void> {
    if (this.preloaded) {
      return;
    }

    const base = this.imgBase && !this.imgBase.endsWith('/') ? `${this.imgBase}/` : (this.imgBase ?? '');
    const images: string[] = [
      `${base}images/Hotspot-02-${imageQuality}.jpg`,
      `${base}images/Hotspot-03-${imageQuality}.jpg`,
      `${base}images/tp.png`,
      `${base}images/customtp.png`,
      `${base}images/navigation.png`,
      `${base}images/customtp-bg.png`,
      `${base}images/Accessories-section.png`,
      `${base}images/JackTp.png`,
      `${base}images/Pose-02.png`,
      `${base}images/tpimages/Click-Blazers.png`,
      `${base}images/tpimages/Click-Jackets.png`,
      `${base}images/tpimages/Click-Collar-and-Cuffs.png`,
      `${base}images/tpimages/Click-Lining.png`,
      `${base}images/tpimages/Click-Trousers.png`,
      `${base}images/tpimages/Click-Ties.png`,
      `${base}images/tpimages/Click-Suits.png`,
      `${base}images/tpimages/Click-Jackets-03.png`,
      `${base}images/tpimages/Click-Party-Celebration.png`,
      `${base}images/tpimages/Click-Style-Tips.png`,
      `${base}images/tpimages/Click-Buttons.png`,
      `${base}images/tpimages/Click-Shirts.png`
    ];

    const videos: string[] = [
      `${base}images/Hotspot-01-${imageQuality}.mp4`,
      `${base}images/Hotspot-04-${imageQuality}.mp4`,
      `${base}images/navigation.mov`
    ];

    const imagePromises = images.map((src) => this.preloadImage(src));
    const videoPromises = videos.map((src) => this.preloadVideo(src));

    // Cache assets in IndexedDB as blobs for offline showroom use
    const cachePromises = [...images, ...videos].map((src) =>
      this.indexedDb.cacheShowroomAsset(src)
    );

    await Promise.all([...imagePromises, ...videoPromises, ...cachePromises]);
    this.preloaded = true;
  }

  getShowroomAssetUrls(imageQuality: '4K' | '8K' = '8K'): string[] {
    const base = this.imgBase && !this.imgBase.endsWith('/') ? `${this.imgBase}/` : (this.imgBase ?? '');
    return [
      `${base}images/Hotspot-01-${imageQuality}.mp4`,
      `${base}images/Hotspot-02-${imageQuality}.jpg`,
      `${base}images/Hotspot-03-${imageQuality}.jpg`,
      `${base}images/Hotspot-04-${imageQuality}.mp4`,
      `${base}images/tp.png`,
      `${base}images/customtp.png`,
      `${base}images/navigation.png`,
      `${base}images/customtp-bg.png`,
      `${base}images/Accessories-section.png`,
      `${base}images/JackTp.png`,
      `${base}images/Pose-02.png`,
      `${base}images/tpimages/Click-Blazers.png`,
      `${base}images/tpimages/Click-Jackets.png`,
      `${base}images/tpimages/Click-Collar-and-Cuffs.png`,
      `${base}images/tpimages/Click-Lining.png`,
      `${base}images/tpimages/Click-Trousers.png`,
      `${base}images/tpimages/Click-Ties.png`,
      `${base}images/tpimages/Click-Suits.png`,
      `${base}images/tpimages/Click-Jackets-03.png`,
      `${base}images/tpimages/Click-Party-Celebration.png`,
      `${base}images/tpimages/Click-Style-Tips.png`,
      `${base}images/tpimages/Click-Buttons.png`,
      `${base}images/tpimages/Click-Shirts.png`,
      `${base}images/navigation.mov`
    ];
  }

  async getAssetUrlMap(imageQuality: '4K' | '8K' = '8K'): Promise<Record<string, string>> {
    const urls = this.getShowroomAssetUrls(imageQuality);

    // When online there is no benefit to resolving blob URLs; just return
    // original strings and trigger background caching.  When offline the
    // IndexedDB service will return blob URLs (or fall back to the original
    // string if nothing is cached).
    if (this.offlineService.isOnline()) {
      urls.forEach(u => {
        this.indexedDb.cacheShowroomAsset(u).catch(() => {});
      });
      return Object.fromEntries(urls.map(u => [u, u] as const));
    }

    const entries = await Promise.all(
      urls.map(async (url) => [url, await this.indexedDb.getOrCacheShowroomAssetUrl(url)] as const)
    );
    return Object.fromEntries(entries);
  }

  private preloadImage(src: string): Promise<void> {
    return new Promise<void>((resolve) => {
      this.loadingService.startTask();
      const img = new Image();
      const complete = () => {
        this.loadingService.endTask();
        resolve();
      };
      img.onload = complete;
      img.onerror = complete;
      img.src = src;
    });
  }

  private preloadVideo(src: string): Promise<void> {
    return new Promise<void>((resolve) => {
      this.loadingService.startTask();
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;

      let finished = false;
      const loadHandler = () => {
        if (finished) return;
        finished = true;
        this.loadingService.endTask();
        resolve();
      };
      video.addEventListener('canplaythrough', loadHandler, { once: true });
      video.addEventListener('error', loadHandler, { once: true });

      video.src = src;
      video.load();
    });
  }

  /**
   * Reset preloaded state (e.g. for testing or cache clear).
   */
  reset(): void {
    this.preloaded = false;
  }
}
