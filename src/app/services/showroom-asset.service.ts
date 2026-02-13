import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

/**
 * Service to preload all assets required for the 3D showroom.
 * Used during login splash flow to ensure assets are ready before transitioning.
 */
@Injectable({ providedIn: 'root' })
export class ShowroomAssetService {
  private readonly imgBase = environment.panoramaImageBasePath || '/';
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

    const imagePromises = images.map((src) => this.preloadImage(src));
    const videoPromises = [
      this.preloadVideo(`${base}images/Hotspot-01-${imageQuality}.mp4`),
      this.preloadVideo(`${base}images/Hotspot-04-${imageQuality}.mp4`),
      this.preloadVideo(`${base}images/navigation.mov`)
    ];

    await Promise.all([...imagePromises, ...videoPromises]);
    this.preloaded = true;
  }

  private preloadImage(src: string): Promise<void> {
    return new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = src;
    });
  }

  private preloadVideo(src: string): Promise<void> {
    return new Promise<void>((resolve) => {
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;

      const loadHandler = () => resolve();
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
