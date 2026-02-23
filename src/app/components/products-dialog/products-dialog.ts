import { Component, input, output, signal, effect, untracked, AfterViewInit, inject } from '@angular/core';
import { CategoryWithSubcategories, SubcategoryWithProducts, ProductFull } from '../../models/product-full.model';
import { IndexedDBService } from '../../services/indexdb.service';

@Component({
  selector: 'products-dialog',
  templateUrl: './products-dialog.html',
  styleUrl: './products-dialog.scss'
})
export class ProductsDialogComponent implements AfterViewInit {
  private readonly indexedDBService = inject(IndexedDBService);

  categoriesWithProducts = input.required<CategoryWithSubcategories[]>();
  open = input<boolean>(false);
  categoryToOpen = input<string>(''); // Add input for category id_name to open
  subcategoryToOpen = input<number | null>(null); // Add input for subcategory id to open
  close = output<void>();
  productClick = output<ProductFull>();
  categoryProcessed = output<void>(); // Notify parent that category has been processed

  protected currentCategoryId = signal<number | null>(null);
  protected currentSubcategories = signal<SubcategoryWithProducts[]>([]);
  protected currentSubcategoryId = signal<number | null>(null);
  protected currentProducts = signal<ProductFull[]>([]);
  protected productsWithCachedImages = signal<ProductFull[]>([]);
  protected imageLoadedMap = signal<Record<number, boolean>>({});

  private lastAutoCategoryIdName: string | null = null;

  constructor() {
    // Set first category as active when categories are loaded
    effect(() => {
      const cats = this.categoriesWithProducts();
      const categoryIdName = this.categoryToOpen();
      const subcategoryIdName = this.subcategoryToOpen();

      if (!cats.length) {
        return;
      }

      // Apply auto-selected category only when categoryToOpen changes
      if (categoryIdName && categoryIdName !== this.lastAutoCategoryIdName) {
        const matchedCategory = cats.find(cat => cat.id_name === categoryIdName);
        if (matchedCategory) {
          this.lastAutoCategoryIdName = categoryIdName;
          this.selectCategory(matchedCategory.id, /* isAuto */ true);

          // If subcategory is specified, select it by id
          if (subcategoryIdName && matchedCategory.subcategories) {
            const matchedSubcategory = matchedCategory.subcategories.find(
              sub => sub.id === subcategoryIdName
            );


            if (matchedSubcategory) {
              this.selectSubcategory(matchedSubcategory.id);
              // Scroll to the selected subcategory
              setTimeout(() => this.scrollToSubcategoryInTabs(matchedSubcategory.id), 200);
            }
          }
          // Scroll to the selected category
          setTimeout(() => this.scrollToCategoryInSidebar(matchedCategory.id), 100);
          // Notify parent to clear categoryToOpen after processing
          setTimeout(() => this.categoryProcessed.emit(), 0);
          return;
        }
      }

      // Otherwise, select first category if none is selected
      if (this.currentCategoryId() === null) {
        this.selectCategory(cats[0].id, /* isAuto */ true);
      }
    });
  }

  ngAfterViewInit(): void {
  }

  protected onProductImageLoad(productId: number): void {
    this.imageLoadedMap.update((state) => ({ ...state, [productId]: true }));
  }

  protected isProductImageLoaded(productId: number): boolean {
    return !!this.imageLoadedMap()[productId];
  }

  protected onImageError(event: Event, productId: number): void {
    const imageElement = event.target as HTMLImageElement;
    imageElement.src = 'assets/images/placeholder.png';
    this.onProductImageLoad(productId);
  }
  public initToggleButton(): void {
    const sidebar = document.querySelector('.col-xxl-2.col-xl-2.col-lg-2.hide-sidebar');
    const content = document.querySelector('.col-xxl-10.col-xl-10.col-lg-10.content-sidebar');

    if (sidebar && content) {
      if (sidebar.classList.contains('hide')) {
        // Show sidebar
        sidebar.classList.remove('hide');
        sidebar.classList.add('open');
        content.classList.remove('hide');
        content.classList.add('open');
      } else {
        // Hide sidebar
        sidebar.classList.remove('open');
        sidebar.classList.add('hide');
        content.classList.remove('open');
        content.classList.add('hide');
      }
    }

    // Keep legacy support
    document.body.classList.toggle('active-class');
  }

  protected selectCategory(categoryId: number, isAutoSelection = false): void {
    if (!isAutoSelection) {
      // User manually selected - update lastAutoCategoryIdName to current category's id_name
      const category = this.categoriesWithProducts().find(c => c.id === categoryId);
      if (category) {
        this.lastAutoCategoryIdName = category.id_name;
      }
    }
    this.currentCategoryId.set(categoryId);
    const category = this.categoriesWithProducts().find(c => c.id === categoryId);
    if (category) {
      if (category.subcategories && category.subcategories.length > 0) {
        this.currentSubcategories.set(category.subcategories);
        // Auto-select first subcategory
        this.selectSubcategory(category.subcategories[0].id);
      } else {
        // No subcategories - clear the lists
        this.currentSubcategories.set([]);
        this.currentSubcategoryId.set(null);
        this.currentProducts.set([]);
      }
    }
  }

  protected async selectSubcategory(subcategoryId: number): Promise<void> {
    this.currentSubcategoryId.set(subcategoryId);
    const subcategory = this.currentSubcategories().find(s => s.id === subcategoryId);
    if (subcategory) {
      const products = subcategory.products || [];

      // Load cached images for all products
      const productsWithCachedImages = await Promise.all(
        products.map(async (product) => {
          const cachedThumbnail = await this.indexedDBService.getOrCacheImage(product.thumbnailUrl);
          const cachedImages = await Promise.all(
            product.imageUrls.map(async (url) => this.indexedDBService.getOrCacheImage(url))
          );
          return { ...product, thumbnailUrl: cachedThumbnail, imageUrls: cachedImages };
        })
      );

      this.imageLoadedMap.set({});
      this.currentProducts.set(productsWithCachedImages);
    } else {
      this.imageLoadedMap.set({});
      this.currentProducts.set([]);
    }
  }

  protected onCategorySelectChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const categoryId = parseInt(select.value, 10);
    this.selectCategory(categoryId);
  }

  protected onClose(): void {
    // Reset category selection for next open
    this.currentCategoryId.set(null);
    this.lastAutoCategoryIdName = null; // Reset to allow same category to be opened again
    this.close.emit();
  }

  protected onProductClick(product: ProductFull): void {
    this.productClick.emit(product);
  }

  private scrollToCategoryInSidebar(categoryId: number): void {
    // Find the category list item in the sidebar
    const categoryElements = document.querySelectorAll('.all-menu-itme li');
    const categories = this.categoriesWithProducts();
    const categoryIndex = categories.findIndex(cat => cat.id === categoryId);

    if (categoryIndex !== -1 && categoryElements[categoryIndex]) {
      const categoryElement = categoryElements[categoryIndex] as HTMLElement;

      // Scroll the sidebar container to show this category
      categoryElement.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest'
      });
    }
  }

  private scrollToSubcategoryInTabs(subcategoryId: number): void {
    // Find the subcategory tab element
    const tabElements = document.querySelectorAll('.tabs .tab-link');
    const subcategories = this.currentSubcategories();
    const subcategoryIndex = subcategories.findIndex(sub => sub.id === subcategoryId);

    if (subcategoryIndex !== -1 && tabElements[subcategoryIndex]) {
      const tabElement = tabElements[subcategoryIndex] as HTMLElement;

      // Scroll the tab container to show this subcategory
      tabElement.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center'
      });
    }
  }
}
