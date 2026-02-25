import { Component, output, input, signal, effect, inject } from '@angular/core';
import { ProductDetail } from '../../models/product-detail.model';
import { IndexedDBService } from '../../services/indexdb.service';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-detail-dialog',
  imports: [],
  templateUrl: './detail-dialog.html',
  styleUrl: './detail-dialog.scss',
})
export class DetailDialog {
  private static readonly LIKE_STORAGE_PREFIX = 'liked-product:';
  private readonly indexedDb = inject(IndexedDBService);
  private readonly productService = inject(ProductService);
  // Input for product data
  product = input.required<ProductDetail>();
  isLiking = signal(false);
  isLiked = signal(false);
  hasNextProduct = input<boolean>(false);
  hasPreviousProduct = input<boolean>(false);

  // Output event for closing dialog
  close = output<void>();
  nextProduct = output<void>();
  previousProduct = output<void>();

  // Current image tracking
  currentIndex = 0;
  cachedImages = signal<string[]>([]);

  // Zoom modal state
  showZoomModal = signal(false);
  showSharePanel = signal(false);
  shareCopied = signal(false);
  zoomLevel = signal(1);
  zoomTransform = signal({ x: 0, y: 0 });
  private isDragging = false;
  private startPos = { x: 0, y: 0 };
  private currentPos = { x: 0, y: 0 };
  private shareCopiedTimeoutId: ReturnType<typeof setTimeout> | null = null;

  // Computed properties
  get images(): string[] {
    const cached = this.cachedImages();
    return cached.length > 0 ? cached : this.product().images;
  }

  get currentImage(): string {
    return this.images[this.currentIndex];
  }

  get productCode(): string {
    return this.product().productCode;
  }

  get sku(): string | null {
    return this.product().sku;
  }

  get description(): string {
    return this.product().description;
  }

  get content(): string {
    return this.product().content;
  }

  get name(): string {
    return this.product().name || '';
  }

  get price(): string {
    return this.product().price || 'N/A';
  }

  get stockStatus(): string {
    return this.product().stockStatus || '';
  }

  get canShare(): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }

    return localStorage.getItem('role') === 'business';
  }

  // Navigate to next image
  nextImage(): void {
    this.currentIndex = (this.currentIndex + 1) % this.images.length;
  }

  // Navigate to previous image
  previousImage(): void {
    this.currentIndex = (this.currentIndex - 1 + this.images.length) % this.images.length;
  }

  // Select image by index (thumbnail click)
  selectImage(index: number): void {
    this.currentIndex = index;
  }

  // Like/favorite the product or unlike if already liked
  likeProduct(): void {
    if (this.isLiking()) return;

    this.isLiking.set(true);
    const productId = this.product().id;

    this.productService.likeProduct(productId?.toString() || '').subscribe({
      next: (response) => {
        console.log('Product like status toggled successfully', response);
        const nextLiked = !this.isLiked();
        this.isLiked.set(nextLiked);
        this.persistLikedState(this.product(), nextLiked);
        this.isLiking.set(false);
      },
      error: (error) => {
        console.error('Error toggling product like status', error);
        this.isLiking.set(false);
      }
    });
  }

  // Close the dialog
  closeDialog(): void {
    this.close.emit();
  }

  // Navigate to next product
  goToNextProduct(): void {
    this.nextProduct.emit();
  }

  // Navigate to previous product
  goToPreviousProduct(): void {
    this.previousProduct.emit();
  }

  // Open zoom modal
  openZoomModal(): void {
    this.showZoomModal.set(true);
    this.zoomLevel.set(1);
    this.zoomTransform.set({ x: 0, y: 0 });
  }

  // Close zoom modal
  closeZoomModal(): void {
    this.showZoomModal.set(false);
    this.zoomLevel.set(1);
    this.zoomTransform.set({ x: 0, y: 0 });
  }

  toggleSharePanel(): void {
    if (!this.canShare) {
      return;
    }

    this.showSharePanel.update((current) => !current);
    this.shareCopied.set(false);
  }

  closeSharePanel(): void {
    this.showSharePanel.set(false);
    this.shareCopied.set(false);
  }

  get shareLink(): string {
    if (typeof window === 'undefined') {
      return '';
    }

    const url = new URL('/shared-product', window.location.origin);
    const productKey = this.product().id ?? this.productCode;
    const encodedProductKey = btoa(String(productKey));
    url.searchParams.set('product', String(encodedProductKey));

    return url.toString();
  }

  async copyShareLink(): Promise<void> {
    const link = this.shareLink;

    if (!link || !navigator?.clipboard?.writeText) {
      return;
    }

    try {
      await navigator.clipboard.writeText(link);
      this.markShareCopied();
    } catch {
      this.shareCopied.set(false);
    }
  }

  // Handle wheel zoom
  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const delta = event.deltaY > 0 ? -0.1 : 0.1;
    const newZoom = Math.max(0.5, Math.min(5, this.zoomLevel() + delta));
    this.zoomLevel.set(newZoom);
  }

  // Handle mouse down for panning
  onMouseDown(event: MouseEvent): void {
    if (this.zoomLevel() > 1) {
      this.isDragging = true;
      this.startPos = {
        x: event.clientX - this.currentPos.x,
        y: event.clientY - this.currentPos.y
      };
    }
  }

  // Handle mouse move for panning
  onMouseMove(event: MouseEvent): void {
    if (this.isDragging) {
      this.currentPos = {
        x: event.clientX - this.startPos.x,
        y: event.clientY - this.startPos.y
      };
      this.zoomTransform.set(this.currentPos);
    }
  }

  // Handle mouse up
  onMouseUp(): void {
    this.isDragging = false;
  }

  constructor() {
    effect(() => {
      const product = this.product();
      this.showSharePanel.set(false);
      this.shareCopied.set(false);
      this.isLiked.set(this.getInitialLikedState(product));
      void this.loadCachedImages(product.images || []);
    });
  }

  private getInitialLikedState(product: ProductDetail): boolean {
    const persisted = this.readPersistedLikedState(product);
    if (persisted !== null) {
      return persisted;
    }

    return !!product.is_liked;
  }

  private getLikeStorageKey(product: ProductDetail): string | null {
    const keyPart = product.id ?? product.productCode;
    if (keyPart === null || keyPart === undefined || keyPart === '') {
      return null;
    }

    return `${DetailDialog.LIKE_STORAGE_PREFIX}${String(keyPart)}`;
  }

  private readPersistedLikedState(product: ProductDetail): boolean | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const storageKey = this.getLikeStorageKey(product);
    if (!storageKey) {
      return null;
    }

    const value = localStorage.getItem(storageKey);
    if (value === null) {
      return null;
    }

    return value === 'true';
  }

  private persistLikedState(product: ProductDetail, liked: boolean): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    const storageKey = this.getLikeStorageKey(product);
    if (!storageKey) {
      return;
    }

    localStorage.setItem(storageKey, String(liked));
  }

  private markShareCopied(): void {
    this.shareCopied.set(true);

    if (this.shareCopiedTimeoutId) {
      clearTimeout(this.shareCopiedTimeoutId);
    }

    this.shareCopiedTimeoutId = setTimeout(() => {
      this.shareCopied.set(false);
      this.showSharePanel.set(false);
    }, 2000);
  }

  private async loadCachedImages(images: string[]): Promise<void> {
    this.currentIndex = 0;
    if (!images || images.length === 0) {
      this.cachedImages.set([]);
      return;
    }

    const cached = await Promise.all(
      images.map(async (url) => this.indexedDb.getOrCacheImage(url))
    );
    this.cachedImages.set(cached.filter(Boolean));
  }

}
