import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { ProductFull } from '../../models/product-full.model';
import { ProductService } from '../../services/product.service';
import { IndexedDBService } from '../../services/indexdb.service';

@Component({
  selector: 'app-shared-product',
  imports: [],
  templateUrl: './shared-product.html',
  styleUrl: './shared-product.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SharedProduct {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly indexedDb = inject(IndexedDBService);
  private readonly destroyRef = inject(DestroyRef);
  private productRequestSub: Subscription | null = null;
  private shareCopiedTimeoutId: ReturnType<typeof setTimeout> | null = null;

  protected product = signal<ProductFull | null>(null);
  protected loading = signal(true);
  protected errorMessage = signal('');

  // Image tracking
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

  // Computed properties
  get images(): string[] {
    const cached = this.cachedImages();
    return cached.length > 0 ? cached : (this.product()?.imageUrls || []);
  }

  get currentImage(): string {
    return this.images[this.currentIndex];
  }

  get productCode(): string {
    return this.product()?.id_name || '';
  }

  get sku(): string | null {
    return this.product()?.sku || null;
  }

  get description(): string {
    return this.product()?.description || '';
  }

  get content(): string {
    return this.product()?.description || '';
  }

  get name(): string {
    return this.product()?.name || '';
  }

  get price(): string {
    return this.product()?.price || 'N/A';
  }

  get stockStatus(): string {
    return this.product()?.stock_status || '';
  }

  get canShare(): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }

    return localStorage.getItem('role') === 'business';
  }

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const product = params.get('product');
        const decoded = atob(product || ''); // Decode in case it's base64 encoded
        this.loadSharedProduct(decoded || product);
      });

    effect(() => {
      const prod = this.product();
      this.showSharePanel.set(false);
      this.shareCopied.set(false);
      if (prod?.imageUrls) {
        void this.loadCachedImages(prod.imageUrls || []);
      }
    });
  }

  private loadSharedProduct(product: string | null): void {
    if (!product) {
      this.loading.set(false);
      this.errorMessage.set('Product not found in URL.');
      this.product.set(null);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    this.product.set(null);

    this.productRequestSub?.unsubscribe();
    this.productRequestSub = this.productService.getProduct(product).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        const apiProduct = response?.data?.product;

        if (!apiProduct) {
          this.errorMessage.set('Product data not found.');
          this.product.set(null);
          this.loading.set(false);
          return;
        }

        this.product.set(apiProduct);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Unable to load product.');
        this.product.set(null);
        this.loading.set(false);
      }
    });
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
    const productKey = this.product()?.id ?? this.productCode;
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

  // Product navigation
  hasPreviousProduct(): boolean {
    // For now, return false as we're viewing a single shared product
    // This can be extended if needed for product galleries
    return false;
  }

  hasNextProduct(): boolean {
    // For now, return false as we're viewing a single shared product
    // This can be extended if needed for product galleries
    return false;
  }

  goToPreviousProduct(): void {
    // Implement if product gallery is needed
  }

  goToNextProduct(): void {
    // Implement if product gallery is needed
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
