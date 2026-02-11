import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class IndexedDBService {
  private dbName = '360-viewer-db';
  private dbVersion = 1;
  private db: IDBDatabase | null = null;

  constructor() {
    this.initDB();
  }

  private async initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        if (!db.objectStoreNames.contains('images')) {
          db.createObjectStore('images', { keyPath: 'url' });
        }

        if (!db.objectStoreNames.contains('products')) {
          db.createObjectStore('products', { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' });
        }
      };
    });
  }

  private async ensureDB(): Promise<IDBDatabase> {
    if (!this.db) {
      await this.initDB();
    }
    return this.db!;
  }

  // Cache image as base64
  async cacheImage(url: string): Promise<void> {
    try {
      const base64 = await this.convertImageToBase64(url);
      const db = await this.ensureDB();

      return new Promise((resolve, reject) => {
        const transaction = db.transaction(['images'], 'readwrite');
        const store = transaction.objectStore('images');
        const data = base64
          ? { url, base64, timestamp: Date.now(), cached: true }
          : { url, base64: null, timestamp: Date.now(), cached: true };

        const request = store.put(data);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } catch {
      // Ignore cache errors - best effort only
    }
  }

  // Convert image URL to base64
  private async convertImageToBase64(url: string): Promise<string | null> {
    return new Promise((resolve) => {
      const img = new Image();
      // Don't set crossOrigin to avoid CORS issues
      // img.crossOrigin = 'Anonymous';
      
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          
          ctx.drawImage(img, 0, 0);
          
          // Try to convert to base64
          try {
            const base64 = canvas.toDataURL('image/jpeg', 0.9);
            resolve(base64);
          } catch {
            // If canvas is tainted, just return the original URL
            resolve(null);
          }
        } catch {
          resolve(null);
        }
      };
      
      img.onerror = () => {
        resolve(null);
      };
      
      // Load image without CORS
      img.src = url;
    });
  }

  // Get cached image
  async getCachedImage(url: string): Promise<string | null> {
    try {
      const db = await this.ensureDB();

      return new Promise((resolve, reject) => {
        const transaction = db.transaction(['images'], 'readonly');
        const store = transaction.objectStore('images');
        const request = store.get(url);

        request.onsuccess = () => {
          if (request.result && request.result.cached) {
            // If we have base64, return it, otherwise return original URL
            if (request.result.base64) {
              // console.log('Retrieved cached base64 image:', url);
              resolve(request.result.base64);
            } else {
              // console.log('Image marked as cached but no base64, returning original URL:', url);
              resolve(url); // Return original URL - browser will use its cache
            }
          } else {
            // console.log('No cached image found for:', url);
            resolve(null);
          }
        };
        request.onerror = () => {
          console.error('Error retrieving cached image:', url, request.error);
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('Error getting cached image:', url, error);
      return null;
    }
  }

  // Cache or get image
  async getOrCacheImage(url: string): Promise<string> {
    // Try to get from cache first
    const cached = await this.getCachedImage(url);
    if (cached) {
      return cached;
    }

    // If not cached and online, cache it and return original URL
    if (navigator.onLine) {
      this.cacheImage(url); // Cache in background
    }

    return url;
  }

  // Save product data
  async saveProduct(product: any): Promise<void> {
    const db = await this.ensureDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['products'], 'readwrite');
      const store = transaction.objectStore('products');
      const request = store.put({ ...product, timestamp: Date.now() });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Get product data
  async getProduct(id: number): Promise<any> {
    const db = await this.ensureDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['products'], 'readonly');
      const store = transaction.objectStore('products');
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Save categories
  async saveCategories(categories: any[]): Promise<void> {
    const db = await this.ensureDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['categories'], 'readwrite');
      const store = transaction.objectStore('categories');

      categories.forEach(category => {
        store.put({ ...category, timestamp: Date.now() });
      });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  // Get all categories
  async getCategories(): Promise<any[]> {
    const db = await this.ensureDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['categories'], 'readonly');
      const store = transaction.objectStore('categories');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Clear all cached data
  async clearCache(): Promise<void> {
    const db = await this.ensureDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['images', 'products', 'categories'], 'readwrite');
      
      transaction.objectStore('images').clear();
      transaction.objectStore('products').clear();
      transaction.objectStore('categories').clear();

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  // Get cache size
  async getCacheSize(): Promise<number> {
    const db = await this.ensureDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['images'], 'readonly');
      const store = transaction.objectStore('images');
      const request = store.count();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}
