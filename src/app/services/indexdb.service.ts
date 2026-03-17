import { Injectable, inject } from '@angular/core';
import { LoadingService } from './loading.service';

@Injectable({
  providedIn: 'root'
})
export class IndexedDBService {
  private readonly loadingService = inject(LoadingService);
  private dbName = '360-viewer-db';
  private dbVersion = 3;
  private db: IDBDatabase | null = null;
  private objectUrls = new Map<string, string>(); // Track all blob URLs for cleanup

  constructor() {
    this.initDB();
  }

  // ==================== DATABASE INITIALIZATION ====================

  private async initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => {
        const error = request.error;
        if (error?.name === 'VersionError') {
          console.warn('[Cache] Version mismatch - resetting...');
          setTimeout(() => this.resetDatabase().then(resolve), 100);
        } else {
          reject(error);
        }
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('[Cache] ✓ Database ready (v' + this.dbVersion + ')');
        resolve();
      };

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;
        ['images', 'showroomAssets', 'products', 'categories'].forEach(store => {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: store === 'products' || store === 'categories' ? 'id' : 'url' });
          }
        });
      };
    });
  }

  private async ensureDB(): Promise<IDBDatabase> {
    if (!this.db) await this.initDB();
    return this.db!;
  }

  async resetDatabase(): Promise<void> {
    try {
      if (this.db) {
        this.db.close();
        this.db = null;
      }

      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(this.dbName);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });

      await this.initDB();
      console.log('[Cache] ✓ Database reset complete');
    } catch (error) {
      console.error('[Cache] Reset failed:', error);
    }
  }

  // ==================== IMAGE CACHING (Product Images) ====================

  async getOrCacheImage(url: string): Promise<string> {
    if (!url || url.startsWith('blob:') || url.startsWith('data:')) {
      return url;
    }

    // ONLINE: Always use original URL, cache in background
    if (navigator.onLine) {
      console.log('[Cache] 🌐 Online - using original baseurl');
      this.cacheImageToDB(url).catch(() => {});
      return url;
    }

    // OFFLINE: Use cached URL only
    console.log('[Cache] 📱 Offline - checking cache...');
    const cached = await this.getFromStore('images', url);
    if (cached?.url) {
      const result = cached.base64 || this.createBlobUrl(cached.blob, url);
      if (result) {
        console.log('[Cache] ✓ Using cached offline URL');
        return result;
      }
    }

    // Offline with no cache
    console.warn('[Cache] ✗ Offline, no cache available');
    return '';
  }

  private async cacheImageToDB(url: string): Promise<void> {
    let data: any = { url, timestamp: Date.now(), cached: true };

    // Try base64 first
    const base64 = await this.convertToBase64(url);
    if (base64) {
      data.base64 = base64;
      data.storedAs = 'base64';
    } else {
      // Fallback to blob
      const blob = await this.fetchBlob(url);
      if (blob) {
        data.blob = blob;
        data.contentType = blob.type;
        data.storedAs = 'blob';
      }
    }

    if (data.base64 || data.blob) {
      await this.saveToStore('images', data);
      console.log(`[Cache] ✓ Stored as ${data.storedAs}`);
    }
  }

  // ==================== SHOWROOM ASSET CACHING ====================

  async getOrCacheShowroomAsset(url: string): Promise<string> {
    if (!url || url.startsWith('blob:')) return url;

    // ONLINE: Always use original URL, cache in background
    if (navigator.onLine) {
      console.log('[Cache] 🌐 Online - using original baseurl (showroom)');
      this.cacheShowroomAssetToDB(url).catch(() => {});
      return url;
    }

    // OFFLINE: Use cached blob URL
    console.log('[Cache] 📱 Offline - checking showroom cache...');
    const cached = await this.getFromStore('showroomAssets', url);
    if (cached?.blob) {
      const blobUrl = this.createBlobUrl(cached.blob, url);
      if (blobUrl) {
        console.log('[Cache] ✓ Using cached offline showroom asset');
        return blobUrl;
      }
    }

    console.warn('[Cache] ✗ Offline, no showroom cache');
    return url;
  }

  private async cacheShowroomAssetToDB(url: string): Promise<void> {
    const blob = await this.fetchBlob(url);
    if (blob) {
      await this.saveToStore('showroomAssets', {
        url,
        blob,
        contentType: blob.type,
        timestamp: Date.now()
      });
    }
  }

  // ==================== GENERIC DATA STORAGE ====================

  async saveProduct(product: any): Promise<void> {
    await this.saveToStore('products', { ...product, timestamp: Date.now() });
  }

  async getProduct(id: number): Promise<any> {
    return await this.getFromStore('products', id);
  }

  async saveCategories(categories: any[]): Promise<void> {
    const db = await this.ensureDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['categories'], 'readwrite');
      categories.forEach(cat => transaction.objectStore('categories').put({ ...cat, timestamp: Date.now() }));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getCategories(): Promise<any[]> {
    const db = await this.ensureDB();
    return new Promise((resolve) => {
      const request = db.transaction(['categories'], 'readonly').objectStore('categories').getAll();
      request.onsuccess = () => resolve(request.result);
    });
  }

  // ==================== INTERNAL HELPER METHODS ====================

  private async convertToBase64(url: string): Promise<string | null> {
    try {
      const blob = await this.fetchBlob(url);
      if (!blob) return null;

      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(
          typeof reader.result === 'string' ? reader.result : null
        );
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  }

  private async fetchBlob(url: string): Promise<Blob | null> {
    this.loadingService.startTask();
    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.warn(`[Cache] Fetch failed (${response.status})`);
        return null;
      }
      return await response.blob();
    } catch (error) {
      console.warn('[Cache] Fetch error:', (error as Error).message);
      return null;
    } finally {
      this.loadingService.endTask();
    }
  }

  private createBlobUrl(blob: Blob | undefined, url: string): string | null {
    if (!blob) return null;
    const existing = this.objectUrls.get(url);
    if (existing) return existing;

    try {
      const blobUrl = URL.createObjectURL(blob);
      this.objectUrls.set(url, blobUrl);
      return blobUrl;
    } catch (error) {
      console.error('[Cache] Object URL error:', error);
      return null;
    }
  }

  private async saveToStore(storeName: string, data: any): Promise<void> {
    const db = await this.ensureDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction([storeName], 'readwrite').objectStore(storeName).put(data);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async getFromStore(storeName: string, key: string | number): Promise<any> {
    const db = await this.ensureDB();
    return new Promise((resolve) => {
      const request = db.transaction([storeName], 'readonly').objectStore(storeName).get(key);
      request.onsuccess = () => resolve(request.result || null);
    });
  }

  // ==================== CACHE MANAGEMENT ====================

  async clearCache(): Promise<void> {
    const db = await this.ensureDB();
    const stores = ['images', 'showroomAssets', 'products', 'categories'];

    return new Promise((resolve) => {
      const transaction = db.transaction(stores, 'readwrite');
      stores.forEach(store => transaction.objectStore(store).clear());

      transaction.oncomplete = () => {
        this.objectUrls.forEach(url => URL.revokeObjectURL(url));
        this.objectUrls.clear();
        console.log('[Cache] ✓ Cleared');
        resolve();
      };
    });
  }

  async getCacheSize(): Promise<number> {
    const db = await this.ensureDB();
    return new Promise((resolve) => {
      const request = db.transaction(['images'], 'readonly').objectStore('images').count();
      request.onsuccess = () => resolve(request.result);
    });
  }

  async debugListCache(): Promise<void> {
    const db = await this.ensureDB();
    const request = db.transaction(['images'], 'readonly').objectStore('images').getAll();

    request.onsuccess = () => {
      const results = request.result;
      console.group(`📦 Cache (${results.length} entries)`);
      results.forEach((entry: any, i: number) => {
        const type = entry.base64 ? '📄 base64' : entry.blob ? '🖼️ blob' : '❌ empty';
        console.log(`${i + 1}. ${type} | ${entry.url.substring(0, 60)}...`);
      });
      console.groupEnd();
    };
  }

  // ==================== BACKWARD COMPATIBILITY ALIASES ====================
  // These methods are kept for compatibility with existing code

  async cacheImage(url: string): Promise<void> {
    await this.cacheImageToDB(url);
  }

  async getCachedImage(url: string): Promise<string | null> {
    const cached = await this.getFromStore('images', url);
    if (!cached?.url) return null;
    return cached.base64 || this.createBlobUrl(cached.blob, url);
  }

  async cacheShowroomAsset(url: string): Promise<void> {
    await this.cacheShowroomAssetToDB(url);
  }

  async getOrCacheShowroomAssetUrl(url: string): Promise<string> {
    return await this.getOrCacheShowroomAsset(url);
  }
}
