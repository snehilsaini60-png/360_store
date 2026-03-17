import { AfterViewInit, Component, signal, inject, computed, OnDestroy } from '@angular/core';
import * as PANOLENS from 'panolens';
import { VideoTexture } from 'three';
import { environment } from '../../../environments/environment';
import { DetailDialog } from '../detail-dialog/detail-dialog';
import { CategoryWithSubcategories, ProductFull } from '../../models/product-full.model';
import { ProductsDialogComponent } from '../products-dialog/products-dialog';
import { CustomizationDialogComponent } from '../customization-dialog/customization-dialog';
import { ProductService } from '../../services/product.service';
import { OfflineService } from '../../services/offline.service';
import { IndexedDBService } from '../../services/indexdb.service';
import { ShowroomAssetService } from '../../services/showroom-asset.service';
import { ShowroomStateService } from '../../services/showroom-state.service';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ProductDetail } from '../../models/product-detail.model';

@Component({
  selector: 'app-showroom',
  templateUrl: './showroom.html',
  styleUrls: ['./showroom.scss'],
  imports: [DetailDialog, ProductsDialogComponent, CustomizationDialogComponent]
})

export class Showroom implements AfterViewInit, OnDestroy {
  private readonly productService = inject(ProductService);
  private readonly offlineService = inject(OfflineService);
  private readonly indexedDBService = inject(IndexedDBService);
  private readonly assetService = inject(ShowroomAssetService);
  private readonly showroomState = inject(ShowroomStateService);
  private imgBase = environment.panoramaImageBasePath;

  protected showDialog = signal(false);
  protected productData = signal<ProductDetail>({
    id: null,
    productCode: '',
    sku: '',
    description: '',
    content: '',
    is_liked: false,
    images: []
  });

  // API-driven product categories with subcategories and products
  protected categoriesWithProducts = signal<CategoryWithSubcategories[]>([]);
  protected showProductsDialog = signal(false);
  protected categoryToOpen = signal<string>('');
  protected subcategoryToOpen = signal<number | null>(null);
  protected showCustomizationDialog = signal(false);

  // Track last selected category and subcategory to restore after detail dialog closes
  private lastSelectedCategory = signal<string>('');
  private lastSelectedSubcategory = signal<number | null>(null);

  // Track current product and product list for navigation
  private currentProductList = signal<ProductFull[]>([]);
  private currentProductIndex = signal<number>(-1);

  // Computed signals for navigation state
  protected hasNextProduct = computed(() => {
    const index = this.currentProductIndex();
    const list = this.currentProductList();
    return index >= 0 && index < list.length - 1;
  });

  protected hasPreviousProduct = computed(() => {
    const index = this.currentProductIndex();
    return index > 0;
  });

  private viewer: any = null;

  private panoramas: Record<string, any> = {};
  private currentHotspot: string = '';

  // Splash overlay: same background as login, fades out when showroom is ready
  protected showSplashOverlay = signal(true);
  protected splashFadeOut = signal(false);

  // Initial hotspot to load
  private initialHotspot: string = '';
  private hotspotNavSub?: Subscription;

  // Image quality based on device capability
  private imageQuality: '4K' | '8K' = '8K';
  private navigationArrowUrl = '';
  private navigationVideoUrl = '';

  constructor(private router: Router) {
    // Detect device capability and set image quality
    this.imageQuality = this.isOldIOSDevice() ? '4K' : '8K';
    // Defer heavy operations
    setTimeout(() => {
      this.fetchCategoriesWithProducts();
      this.setupOfflineSupport();
    }, 100);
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
    // iPhone 6/7/8 and older iPads have lower resolutions
    if (screenWidth < 1125 || screenHeight < 2436) {
      return true;
    }

    // Check available memory if possible (experimental API)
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

  private setupOfflineSupport(): void {
    // Cache showroom assets in IndexedDB for offline use
    void this.assetService.preloadAll(this.imageQuality);

    // Monitor network status
    this.offlineService.onNetworkStatusChange((isOnline) => {
      // Network status changed
    });
  }

  private fetchCategoriesWithProducts(): void {
    this.productService.getCategoriesWithProducts().subscribe({
      next: async (response) => {
        if (response.success && response.data?.categories) {
          this.categoriesWithProducts.set(response.data.categories);

          // Cache categories to IndexedDB
          await this.indexedDBService.saveCategories(response.data.categories);

          // Cache all product images in background
          this.cacheAllProductImages(response.data.categories);
        }
      },
      error: async (err) => {
        // If offline, try to load from IndexedDB
        const cachedCategories = await this.indexedDBService.getCategories();
        if (cachedCategories && cachedCategories.length > 0) {
          this.categoriesWithProducts.set(cachedCategories);
        }
      }
    });
  }

  private cacheAllProductImages(categories: CategoryWithSubcategories[]): void {
    // Cache product images in background
    categories.forEach(category => {
      if (category.subcategories) {
        category.subcategories.forEach(subcategory => {
          if (subcategory.products) {
            subcategory.products.forEach(product => {
              if (product.imageUrls && product.imageUrls.length > 0) {
                product.imageUrls.forEach(imageUrl => {
                  this.indexedDBService.cacheImage(imageUrl).catch((err: Error) => {
                    // Silently fail - image will be loaded from network when needed
                  });
                });
              }
            });
          }
        });
      }
    });
  }

  protected openProductsDialog(categoryIdName?: string, subcategoryId?: number): void {
    if (categoryIdName) {
      this.categoryToOpen.set(categoryIdName);
    }
    if (subcategoryId) {
      this.subcategoryToOpen.set(subcategoryId);
    }
    this.showProductsDialog.set(true);
  }

  protected closeProductsDialog(): void {
    this.showProductsDialog.set(false);
    this.categoryToOpen.set(''); // Reset category on close
    this.subcategoryToOpen.set(null); // Reset subcategory on close
  }

  protected onCategoryProcessed(): void {
    // Clear categoryToOpen and subcategoryToOpen after they have been processed by the dialog
    this.categoryToOpen.set('');
    this.subcategoryToOpen.set(null);
  }

  protected async onProductSelected(product: ProductFull): Promise<void> {
    // Find the category and subcategory that contains this product
    const categories = this.categoriesWithProducts();
    let foundCategoryIdName = '';
    let foundSubcategoryId: number | null = null;
    let productList: ProductFull[] = [];

    for (const category of categories) {
      if (category.subcategories) {
        for (const subcategory of category.subcategories) {
          if (subcategory.products && subcategory.products.some(p => p.id === product.id)) {
            foundCategoryIdName = category.id_name;
            foundSubcategoryId = subcategory.id;
            productList = subcategory.products;
            break;
          }
        }
        if (foundCategoryIdName) break;
      }
    }

    // Store the category and subcategory info before opening detail dialog
    this.lastSelectedCategory.set(foundCategoryIdName);
    this.lastSelectedSubcategory.set(foundSubcategoryId);

    // Store product list and current index
    this.currentProductList.set(productList);
    const productIndex = productList.findIndex(p => p.id === product.id);
    this.currentProductIndex.set(productIndex);

    // Load product detail
    await this.loadProductDetail(product);
    this.showDialog.set(true);
  }
  async ngAfterViewInit(): Promise<void> {
    this.initialHotspot = this.showroomState.getPendingHotspot() ?? '';

    this.hotspotNavSub = this.showroomState.navigateToHotspot$.subscribe(hotspot => {
      if (this.viewer && this.panoramas[hotspot]) {
        this.goToPanorama(hotspot);
      }
    });

    setTimeout(async () => {
      try {
        if (!this.assetService.isPreloaded()) {
          await this.assetService.preloadAll(this.imageQuality);
        } else {
          // Assets already preloaded from login/welcome, hide splash immediately
          this.splashFadeOut.set(true);
          setTimeout(() => this.showSplashOverlay.set(false), 100);
        }

        this.initPanoramaViewer();
        this.initTabFunctionality();
        this.initToggleButton();
      } catch { /* already handled */ }
    }, 200);
  }

  ngOnDestroy(): void {
    this.hotspotNavSub?.unsubscribe();
  }

  private async initPanoramaViewer(): Promise<void> {

    const container = document.getElementById('viewer-container');

    if (!container) return;

    // if we're online there's no need to look up a blob URL map – we
    // can just pass through the original addresses.  offlineService tells
    // us when we're offline so we can lazily build a map only when needed.
    const assetUrlMap = this.offlineService.isOnline()
      ? {}
      : await this.assetService.getAssetUrlMap(this.imageQuality);

    const resolveAsset = (url: string) => assetUrlMap[url] ?? url;

    const hotspot01Url = resolveAsset(`${this.imgBase}images/Hotspot-01-${this.imageQuality}.mp4`);
    const hotspot02Url = resolveAsset(`${this.imgBase}images/Hotspot-02-${this.imageQuality}.jpg`);
    const hotspot03Url = resolveAsset(`${this.imgBase}images/Hotspot-03-${this.imageQuality}.jpg`);
    const hotspot04Url = resolveAsset(`${this.imgBase}images/Hotspot-04-${this.imageQuality}.mp4`);
    const customTpBgUrl = resolveAsset(`${this.imgBase}images/customtp-bg.png`);
    const accessoriesUrl = resolveAsset(`${this.imgBase}images/Accessories-section.png`);
    const tpUrl = resolveAsset(`${this.imgBase}images/tp.png`);
    const blazersUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Blazers.png`);
    const jacketsUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Jackets.png`);
    const collarCuffsUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Collar-and-Cuffs.png`);
    const liningUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Lining.png`);
    const trousersUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Trousers.png`);
    const tiesUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Ties.png`);
    const suitsUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Suits.png`);
    const jackets03Url = resolveAsset(`${this.imgBase}images/tpimages/Click-Jackets-03.png`);
    const partyUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Party-Celebration.png`);
    const styleTipsUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Style-Tips.png`);
    const buttonsUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Buttons.png`);
    const shirtsUrl = resolveAsset(`${this.imgBase}images/tpimages/Click-Shirts.png`);
    const jackTpUrl = resolveAsset(`${this.imgBase}images/JackTp.png`);
    const navigationUrl = resolveAsset(`${this.imgBase}images/navigation.png`);
    const navigationVideoUrl = resolveAsset(`${this.imgBase}images/navigation.mov`);
    this.navigationArrowUrl = navigationUrl;
    this.navigationVideoUrl = navigationVideoUrl;

    container.style.backgroundImage = `url(${hotspot04Url})`;
    container.style.backgroundSize = 'cover';
    container.style.backgroundPosition = 'center';
    container.style.backgroundRepeat = 'no-repeat';

    this.viewer = new (PANOLENS as any).Viewer({
      container,
      autoRotate: false,
      controlBar: false,
      autoHideInfospot: false,
      output: 'console',
      enableReticle: false
    });

    // Enable mouse wheel zoom with limits
    const controls = (this.viewer as any).OrbitControls || (this.viewer as any).controls;
    if (controls) {
      controls.enableZoom = true;
      controls.minFov = 40;  // minimum zoom-in (lower = more zoom in)
      controls.maxFov = 60;  // maximum zoom-out (higher = further out)
      controls.zoomSpeed = 0.8;
    }

    // 1️⃣ Create all panoramas
    const videoOptions = {
      autoplay: true,
      muted: true,
      loop: true,
      playsinline: true,
      crossOrigin: 'anonymous'
    };

    // Create panoramas with error handling
    try {
      this.panoramas = {
        Hotspot01: new (PANOLENS as any).VideoPanorama(hotspot01Url, videoOptions),
        Hotspot02: new (PANOLENS as any).ImagePanorama(hotspot02Url),
        Hotspot03: new (PANOLENS as any).ImagePanorama(hotspot03Url),
        Hotspot04: new (PANOLENS as any).VideoPanorama(hotspot04Url, videoOptions)
      };

      // Add error listeners to each panorama
      Object.keys(this.panoramas).forEach((key) => {
        const panorama = this.panoramas[key];
        panorama.addEventListener('error', (err: Error) => {
          alert(`Failed to load ${key}. Please ensure you're online for the first load, or check your cache.`);
        });
      });
    } catch (error) {
      alert('Failed to initialize panoramas. Please refresh the page.');
      return;
    }

    // Add all panoramas to viewer first
    Object.values(this.panoramas).forEach((p: any) => this.viewer.add(p));

    // Force load all panorama textures immediately for offline support
    Object.keys(this.panoramas).forEach((key) => {
      const panorama = this.panoramas[key];
      if (panorama.material && panorama.material.map) {
        // Force texture to load
        panorama.material.map.needsUpdate = true;
      }
    });

    const videoHotspots = ['Hotspot01', 'Hotspot04'];
    const defaultHotspot = 'Hotspot04';

    videoHotspots.forEach((key) => this.optimizeVideoPanorama(key));
    this.pauseVideoPanorama('Hotspot0');
    // Determine which hotspot to load (initial from query param or default)
    const hotspotToLoad = this.initialHotspot && this.panoramas[this.initialHotspot]
      ? this.initialHotspot
      : defaultHotspot;

    this.viewer.setPanorama(this.panoramas[hotspotToLoad]);
    this.currentHotspot = hotspotToLoad;
    this.showroomState.currentHotspot.set(hotspotToLoad);

    this.playVideoPanorama(hotspotToLoad);

    this.panoramas[hotspotToLoad].addEventListener('load', () => {
      this.focusLeftWall();
      this.splashFadeOut.set(true);
      setTimeout(() => this.showSplashOverlay.set(false), 600);
    }, { once: true });

    // Add event listeners to track hotspot changes
    Object.keys(this.panoramas).forEach((key) => {
      this.panoramas[key].addEventListener('enter', () => {
        this.currentHotspot = key;
        this.showroomState.currentHotspot.set(key);
        // Play the video panorama when it becomes active
        if (videoHotspots.includes(key)) {
          this.playVideoPanorama(key);
        }
      });

      this.panoramas[key].addEventListener('leave', () => {
        // Pause video panoramas when leaving so only the active one runs
        if (videoHotspots.includes(key)) {
          this.pauseVideoPanorama(key);
        }
      });
    });
    if (this.currentHotspot === 'Hotspot01') {
      this.addNavigationArrow('Hotspot01', 'Hotspot02', 100, -100, -5000);
      setTimeout(() => {
        this.addNavigationArrow('Hotspot01', 'Hotspot04', -5000, 100, 100);
      }, 100);
    } else if (this.currentHotspot === 'Hotspot02') {

      this.addNavigationArrow('Hotspot02', 'Hotspot01', -5000, 100, 100);
    } else if (this.currentHotspot === 'Hotspot03') {

      this.addNavigationArrow('Hotspot03', 'Hotspot04', -5000, 100, -700);
    } else {
      await this.addNavigationArrow('Hotspot04', 'Hotspot01', -5000, 100, 100);
      setTimeout(() => {
        this.addNavigationArrow('Hotspot04', 'Hotspot03', 100, -100, 5000);
      }, 100); // Delay to ensure videos are loaded
    }

    // 2️⃣ Add btn6 Infospot (button) on Hotspot02 to go to Hotspot01
    const customTp = new PANOLENS.Infospot(18, customTpBgUrl);
    // x,y,z 

    customTp.position.set(-3, 1, 24);

    customTp.addHoverText(' ', 1);

    customTp.element.id = "customBox1";
    customTp.addEventListener('click', () => {
      this.openCustomizationDialog();
    });


    this.panoramas['Hotspot02'].add(customTp);



    // 2️⃣ Add btn6 Infospot (button) on Hotspot02 to go to Hotspot01
    const accessoriesBox = new PANOLENS.Infospot(16, accessoriesUrl, false);
    // x,y,z 
    accessoriesBox.position.set(14, -4, -22);
    accessoriesBox.addHoverText(' ', 1);
    accessoriesBox.element.id = "customBox";
    accessoriesBox.addEventListener('click', () => {
      this.openProductsDialog('cat_accessories');
    });

    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    // customtp.addEventListener('click', () => this.goToPanorama('Hotspot01'));

    this.panoramas['Hotspot02'].add(accessoriesBox);


    // 2️⃣ Add vestsBox Infospot for Vest category
    const vestsBox = new PANOLENS.Infospot(15, tpUrl, false);
    vestsBox.position.set(19, -3, 12);
    vestsBox.addHoverText(' ', 1);
    vestsBox.element.id = "infospot-vest";
    vestsBox.addEventListener('click', () => {
      this.openProductsDialog('cat_vest');
    });
    this.panoramas['Hotspot01'].add(vestsBox);



    // 2️⃣ Add blazersBox Infospot for Vest category
    const blazersBox = new PANOLENS.Infospot(12, blazersUrl, false);
    blazersBox.position.set(17, -3, 10);
    blazersBox.addHoverText(' ', 1);
    blazersBox.element.id = "infospot-blazer";
    blazersBox.addEventListener('click', () => {
      this.openProductsDialog('cat_jackets');
    });
    this.panoramas['Hotspot04'].add(blazersBox);

    // 2️⃣ Add overcoatsBox Infospot for Overcoats Ladies category
    const overcoatsBox = new PANOLENS.Infospot(10, jacketsUrl, false);
    overcoatsBox.position.set(17, -3, -12);
    overcoatsBox.addHoverText(' ', 1);
    overcoatsBox.element.id = "infospot-overcoat";
    overcoatsBox.addEventListener('click', () => {
      this.openProductsDialog('cat_over_coat'); // Open Overcoats Ladies subcategory
    });
    this.panoramas['Hotspot04'].add(overcoatsBox);



    // 2️⃣ Add collorsBox Infospot for Collar & Cuffs (Accessories category)
    const collorsBox = new PANOLENS.Infospot(10, collarCuffsUrl, false);
    collorsBox.position.set(-1, -1, -15);
    collorsBox.addHoverText(' ', 1);
    collorsBox.element.id = "infospot-collors";
    collorsBox.addEventListener('click', () => {
      // Pass the subcategory id for Collar & Felts (check console for actual id)
      this.openProductsDialog('cat_accessories', 48); // Update with correct subcategory id
    });
    this.panoramas['Hotspot02'].add(collorsBox);
    // 2️⃣ Add collorsBox Infospot for Collar & Cuffs (Accessories category)
    const liningBox = new PANOLENS.Infospot(11, liningUrl, false);
    liningBox.position.set(-10, -2, -14);
    liningBox.addHoverText(' ', 1);
    liningBox.element.id = "infospot-lining";
    liningBox.addEventListener('click', () => {
      // Pass the subcategory id for Collar & Felts (check console for actual id)
      this.openProductsDialog('cat_lining', 24); // Update with correct subcategory id
    });
    this.panoramas['Hotspot02'].add(liningBox);

    // 2️⃣ Add trousersBox Infospot for Vest category
    const trousersBox = new PANOLENS.Infospot(9, trousersUrl, false);
    trousersBox.position.set(11, -1.4, 7);
    trousersBox.addHoverText(' ', 1);
    trousersBox.element.id = "infospot-trousers";
    trousersBox.addEventListener('click', () => {
      this.openProductsDialog('cat_trousers');
    });
    this.panoramas['Hotspot02'].add(trousersBox);

    // 2️⃣ Add tiesBox Infospot for Vest category
    const tiesBox = new PANOLENS.Infospot(4, tiesUrl, false);
    tiesBox.position.set(11, 0.5, 0.7);
    tiesBox.addHoverText(' ', 1);
    tiesBox.element.id = "infospot-ties";
    tiesBox.addEventListener('click', () => {
      this.openProductsDialog('cat_ties');
    });
    this.panoramas['Hotspot02'].add(tiesBox);

    // 2️⃣ Add tiesBox Infospot for Vest category
    const suitsBox = new PANOLENS.Infospot(9, suitsUrl, false);
    suitsBox.position.set(20, 1.1, -10);
    suitsBox.addHoverText(' ', 1);
    suitsBox.element.id = "infospot-suits";
    suitsBox.addEventListener('click', () => {
      this.openProductsDialog('cat_suits');
    });
    this.panoramas['Hotspot03'].add(suitsBox);

    // 2️⃣ Add jacketBox Infospot for Vest category
    const jacketBox = new PANOLENS.Infospot(7, jackets03Url, false);
    jacketBox.position.set(10.3, -1.7, 5);
    jacketBox.addHoverText(' ', 1);
    jacketBox.element.id = "infospot-jackets";
    jacketBox.addEventListener('click', () => {
      this.openProductsDialog('cat_jackets');
    });
    this.panoramas['Hotspot03'].add(jacketBox);

    // 2️⃣ Add weddingBox Infospot for Wedding & Celebration category
    const party_celebration = new PANOLENS.Infospot(5.5, partyUrl, false);
    party_celebration.position.set(0.8, 0.1, -6);
    party_celebration.addHoverText(' ', 1);
    party_celebration.element.id = "infospot-party_&_celebration";
    party_celebration.addEventListener('click', () => {
      this.openProductsDialog('cat_party_&_celebration');
    });
    this.panoramas['Hotspot03'].add(party_celebration);

    // 2️⃣ Add styleTipsBox Infospot for Style Tips category
    const styleTipsBox = new PANOLENS.Infospot(6, styleTipsUrl, false);
    styleTipsBox.position.set(-0.8, -1, 8);
    styleTipsBox.addHoverText(' ', 1);
    styleTipsBox.element.id = "infospot-style-tips";
    styleTipsBox.addEventListener('click', () => {
      this.openProductsDialog('cat_style_tips');
    });
    this.panoramas['Hotspot03'].add(styleTipsBox);

    // 2️⃣ Add buttonsBox Infospot for Vest category
    const buttonsBox = new PANOLENS.Infospot(7, buttonsUrl, false);
    buttonsBox.position.set(-6, -3, 12);
    buttonsBox.addHoverText(' ', 1);
    buttonsBox.element.id = "infospot-buttons";
    buttonsBox.addEventListener('click', () => {
      this.openProductsDialog('cat_buttons');
    });
    this.panoramas['Hotspot03'].add(buttonsBox);


    // 2️⃣ Add shirtsBox Infospot for Vest category
    const shirtsBox = new PANOLENS.Infospot(9, shirtsUrl, false);
    shirtsBox.position.set(11, -1, -6);
    shirtsBox.addHoverText(' ', 1);
    shirtsBox.element.id = "infospot-shirts";
    shirtsBox.addEventListener('click', () => {
      this.openProductsDialog('cat_shirts');
    });
    this.panoramas['Hotspot02'].add(shirtsBox);
    // 3️⃣ Add bmbJack Infospot for another category
    const bmbJack = new PANOLENS.Infospot(14, jackTpUrl, false);
    bmbJack.position.set(19, -3, -9);
    bmbJack.addHoverText(' ', 1);
    bmbJack.element.id = "infospot-jacket";
    bmbJack.addEventListener('click', () => {
      this.openProductsDialog('cat_bomber_jacket');
    });
    this.panoramas['Hotspot01'].add(bmbJack);

    this.updateHoverCirclePosition(container);
    this.setupPopupAndButton();

  }

  private updateHoverCirclePosition(container: HTMLElement | null): void {
    const hoverCircle = document.getElementById('hoverCircle');
    if (hoverCircle && container) {
      container.addEventListener('mousemove', (e: MouseEvent) => {
        hoverCircle.style.display = 'block';
        hoverCircle.style.left = `${e.clientX}px`;
        hoverCircle.style.top = `${e.clientY}px`;
      });
      container.addEventListener('mouseleave', () => (hoverCircle.style.display = 'none'));
    }
  }

  /**
   * Optimize video panorama for better performance
   */
  private optimizeVideoPanorama(hotspotKey: string): void {
    const panorama = this.panoramas[hotspotKey];
    if (!panorama || !panorama.videoElement) return;

    const video = panorama.videoElement;

    // Performance optimizations
    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('playsinline', 'true');
    video.preload = 'auto';

    // Reduce video quality if needed for better FPS
    // This forces the browser to optimize rendering
    video.style.imageRendering = 'optimizeSpeed';
  }

  /**
   * Play video panorama
   */
  private playVideoPanorama(hotspotKey: string): void {
    const panorama = this.panoramas[hotspotKey];
    if (!panorama || !panorama.videoElement) return;

    panorama.videoElement.play().catch((err: Error) => { });
  }

  /**
   * Pause video panorama to save resources
   */
  private pauseVideoPanorama(hotspotKey: string): void {
    const panorama = this.panoramas[hotspotKey];
    if (!panorama || !panorama.videoElement) return;

    panorama.videoElement.pause();
  }

  /**
   * Add a navigation arrow infospot from one hotspot to another
   * @param fromHotspot - The hotspot to add the arrow to
   * @param toHotspot - The destination hotspot
   * @param x - X position (-10000 to 10000, Left/Right)
   * @param y - Y position (-2000 to 2000, Up/Down)
   * @param z - Z position (-10000 to 10000, Forward/Backward)
   */
  private async addNavigationArrow(
    fromHotspot: string,
    toHotspot: string,
    x: number,
    y: number,
    z: number
  ): Promise<void> {
    if (!this.panoramas[fromHotspot]) {
      console.warn(`Navigation arrow not added: Panorama "${fromHotspot}" not found`);
      return;
    }

    const arrowUrl = this.navigationArrowUrl || `${this.imgBase}images/navigation.png`;
    const arrow = new PANOLENS.Infospot(400, arrowUrl);
    arrow.position.set(x, y, z);
    arrow.addEventListener('click', () => this.goToPanorama(toHotspot));
    this.panoramas[fromHotspot].add(arrow);

    // Wait for next frame to ensure arrow is properly rendered
    await new Promise(resolve => setTimeout(resolve, 0));

    console.log(`✓ Navigation arrow added:`, {
      from: fromHotspot,
      to: toHotspot,
      position: { x, y, z },
      visible: arrow.visible,
      element: arrow.element
    });
  }

  private async addNavigationArrowVideo(
    fromHotspot: string,
    toHotspot: string,
    x: number,
    y: number,
    z: number
  ): Promise<void> {
    if (!this.panoramas[fromHotspot]) {
      console.warn(`Navigation arrow not added: Panorama "${fromHotspot}" not found`);
      return;
    }

    // Create video element for animated navigation
    const video = document.createElement('video');
    video.src = this.navigationVideoUrl || `${this.imgBase}images/navigation.mov`;
    video.loop = true;
    video.muted = true;
    video.autoplay = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.style.display = 'none';
    document.body.appendChild(video);

    // Create infospot with video texture
    const arrow = new PANOLENS.Infospot(400);

    // Wait for video to load
    await new Promise<void>((resolve) => {
      const loadHandler = () => {
        const videoTexture = new VideoTexture(video);
        videoTexture.needsUpdate = true;
        arrow.material.map = videoTexture;
        arrow.material.needsUpdate = true;

        video.play().catch(err => console.warn('Video autoplay failed:', err));
        resolve();
      };

      if (video.readyState >= 2) {
        loadHandler();
      } else {
        video.addEventListener('loadeddata', loadHandler, { once: true });
      }
    });

    arrow.position.set(x, y, z);
    arrow.addEventListener('click', () => this.goToPanorama(toHotspot));
    this.panoramas[fromHotspot].add(arrow);

    // Wait for next frame to ensure arrow is properly rendered
    await new Promise(resolve => setTimeout(resolve, 0));

    console.log(`✓ Navigation arrow added:`, {
      from: fromHotspot,
      to: toHotspot,
      position: { x, y, z },
      visible: arrow.visible,
      element: arrow.element
    });
  }

  private goToPanorama(hotspot: string): void {
    console.log(hotspot);
    if (hotspot === 'Hotspot01') {
      // No need to navigate if already on the target hotspot
      this.addNavigationArrow('Hotspot01', 'Hotspot02', 100, -100, -5000);
      this.addNavigationArrow('Hotspot01', 'Hotspot04', -5000, 100, 100);
    } else if (hotspot === 'Hotspot02') {

      this.addNavigationArrow('Hotspot02', 'Hotspot01', -5000, 100, 100);
    } else if (hotspot === 'Hotspot03') {

      this.addNavigationArrow('Hotspot03', 'Hotspot04', -5000, 100, -700);
    }
    const container = document.getElementById('viewer-container');
    if (!container || !this.viewer || !this.panoramas[hotspot]) return;

    // Add fade-out class
    container.classList.add('fade-out');

    // Wait for fade-out to complete (500ms) before switching panorama
    setTimeout(() => {
      const targetPanorama = this.panoramas[hotspot];

      // Ensure panorama is loaded before switching

      this.viewer.setPanorama(targetPanorama);
      this.currentHotspot = hotspot;
      this.showroomState.currentHotspot.set(hotspot);

      // Wait for panorama to fully load before setting orientation
      setTimeout(() => {
        this.focusLeftWall();
      }, 300);

      // Add fade-in effect after changing panorama
      container.classList.remove('fade-out');
      container.classList.add('fade-in');

      // Remove fade-in after animation completes
      setTimeout(() => container.classList.remove('fade-in'), 250);
    }, 250);
  }

  private focusLeftWall(degree = -90.6): void {
    if (!this.viewer || !this.viewer.camera) return;

    const camera = this.viewer.camera;
    const controls = this.viewer.OrbitControls || this.viewer.controls;

    if (!controls) return;

    // Convert degrees to radians
    const targetAzimuth = (degree * Math.PI) / 180;

    // For PANOLENS, we need to work with spherical coordinates
    // The camera looks at the center from a distance
    const radius = 1;
    const theta = Math.PI / 2; // vertical angle (0 = top, PI = bottom, PI/2 = middle)
    const phi = targetAzimuth + Math.PI; // horizontal angle

    // Calculate camera position using spherical coordinates
    camera.position.x = radius * Math.sin(theta) * Math.sin(phi);
    camera.position.y = radius * Math.cos(theta);
    camera.position.z = radius * Math.sin(theta) * Math.cos(phi);

    // Make camera look at center
    camera.lookAt(0, 0, 0);

    // Update controls target to center
    controls.target.set(0, 0, 0);

    // Disable auto-rotate
    controls.autoRotate = false;

    // Force update
    controls.update();
  }



  private setupPopupAndButton(): void {
    // List of all infospot IDs to manage
    const infospotIds = ['infospot-vest', 'infospot-jacket'];

    // Initially hide all infospots
    infospotIds.forEach(id => {
      const button = document.getElementById(id);
      if (button) {
        button.style.display = 'none';
      }
    });

    // Show infospots when entering Hotspot01
    this.panoramas['Hotspot01'].addEventListener('enter', () => {
      infospotIds.forEach(id => {
        const button = document.getElementById(id);
        if (button) {
          button.style.display = 'block';
        }
      });
    });

    // Hide infospots and close dialog when leaving Hotspot01
    this.panoramas['Hotspot01'].addEventListener('leave', () => {
      infospotIds.forEach(id => {
        const button = document.getElementById(id);
        if (button) {
          button.style.display = 'none';
        }
      });

      // Close dialog when leaving hotspot
      this.showProductsDialog.set(false);
    });

    // Hide infospots when entering other hotspots
    ['Hotspot02', 'Hotspot03', 'Hotspot04'].forEach(key => {
      this.panoramas[key].addEventListener('enter', () => {
        infospotIds.forEach(id => {
          const button = document.getElementById(id);
          if (button) button.style.display = 'none';
        });
      });
    });
  }

  // Tab functionality (converted from jQuery)
  private initTabFunctionality(): void {
    const tabItems = document.querySelectorAll('ul.tabs li');

    tabItems.forEach((tabItem) => {
      tabItem.addEventListener('click', () => {
        const tabId = tabItem.getAttribute('data-tab');

        if (!tabId) return;

        // Tab click functionality - can be extended if needed
      });
    });
  }

  // Toggle button functionality
  private initToggleButton(): void {
    const toggleButton = document.getElementById('toggleButton');

    if (toggleButton) {
      toggleButton.addEventListener('click', () => {
        document.body.classList.toggle('active-class');
      });
    }
  }

  protected async openProductDialog(product: ProductFull): Promise<void> {
    // Get cached images or use original URLs
    const images = await Promise.all(
      product.imageUrls.map(async (url) => {
        const cached = await this.indexedDBService.getCachedImage(url);
        return cached || url;
      })
    );

    const productDetail: ProductDetail = {
      id: product.id,
      productCode: product.id_name,
      sku: product.sku,
      description: product.description,
      content: product.description,
      images: images,
      is_liked: product.is_liked,
    };
    this.productData.set(productDetail);
    this.showDialog.set(true);
  }

  protected closeProductDialog(): void {
    this.showDialog.set(false);

    // Restore previously selected category and subcategory
    const categoryIdName = this.lastSelectedCategory();
    const subcategoryId = this.lastSelectedSubcategory();

    if (categoryIdName) {
      this.categoryToOpen.set(categoryIdName);
      this.subcategoryToOpen.set(subcategoryId);
      // Reopen products dialog with the stored category and subcategory
      this.showProductsDialog.set(true);
    }
  }

  protected async onNextProduct(): Promise<void> {
    if (this.hasNextProduct()) {
      const newIndex = this.currentProductIndex() + 1;
      this.currentProductIndex.set(newIndex);
      const nextProduct = this.currentProductList()[newIndex];
      await this.loadProductDetail(nextProduct);
    }
  }

  protected async onPreviousProduct(): Promise<void> {
    if (this.hasPreviousProduct()) {
      const newIndex = this.currentProductIndex() - 1;
      this.currentProductIndex.set(newIndex);
      const previousProduct = this.currentProductList()[newIndex];
      await this.loadProductDetail(previousProduct);
    }
  }

  private async loadProductDetail(product: ProductFull): Promise<void> {
    // Get cached images or use original URLs
    const images = await Promise.all(
      product.imageUrls.map(async (url) => {
        const cached = await this.indexedDBService.getCachedImage(url);
        return cached || url;
      })
    );

    const productDetail: ProductDetail = {
      id: product.id,
      productCode: product.id_name,
      sku: product.sku,
      description: product.description,
      content: product.description,
      images: images,
      name: product.name,
      price: product.price,
      stockStatus: product.stock_status,
      is_liked: product.is_liked
    };
    this.productData.set(productDetail);
  }

  protected openCustomizationDialog(): void {
    this.showCustomizationDialog.set(true);
  }

  protected closeCustomizationDialog(): void {
    this.showCustomizationDialog.set(false);
  }

}

