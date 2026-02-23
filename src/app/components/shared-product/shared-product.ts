import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { ProductFull } from '../../models/product-full.model';
import { ProductService } from '../../services/product.service';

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
  private readonly destroyRef = inject(DestroyRef);
  private productRequestSub: Subscription | null = null;

  protected product = signal<ProductFull | null>(null);
  protected loading = signal(true);
  protected errorMessage = signal('');

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const product = params.get('product');
        const decoded = atob(product || ''); // Decode in case it's base64 encoded
        this.loadSharedProduct(decoded || product);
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
}
