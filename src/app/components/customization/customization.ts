import { Component, AfterViewInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule, KeyValuePipe, Location } from '@angular/common';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { environment } from '../../../environments/environment';
import { GarmentService } from '../../services/garment.service';
import { ShowroomStateService } from '../../services/showroom-state.service';
import { GarmentData, Fabric, Style, ColorContrast } from '../../models/garment.model';

@Component({
  selector: 'app-customization',
  templateUrl: './customization.html',
  styleUrls: ['./customization.scss'],
  imports: [KeyValuePipe, CommonModule],
})
export class Customization implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly garmentService = inject(GarmentService);
  private readonly showroomState = inject(ShowroomStateService);
  protected customizationType = signal<string>('shirt');
  protected garmentData = signal<GarmentData | null>(null);
  protected solidFabrics = signal<Fabric[]>([]);
  protected patternFabrics = signal<Fabric[]>([]);
  protected customizableSolidFabrics = computed(() =>
    this.solidFabrics().filter((fabric) => fabric['is_customization_allowed'] === 1)
  );
  protected customizablePatternFabrics = computed(() =>
    this.patternFabrics().filter((fabric) => fabric['is_customization_allowed'] === 1)
  );
  protected styles = signal<{ [key: string]: Style[] }>({});
  protected color_contrast = signal<ColorContrast | null>(null);
  protected selectedFabric = signal<Fabric | null>(null);
  protected uvTilingX = signal<number>(10);
  protected uvTilingY = signal<number>(10);
  protected showTilingControls = signal<boolean>(false);
  protected activeTab = signal<'fabric' | 'style' | 'contrast' | 'measurements'>('fabric');
  protected selectedStyles = signal<{ [key: string]: Style }>({});
  protected meshPickerActive = signal<boolean>(false);
  protected cuffVisible = signal<boolean>(true);
  protected sleeveIsShort = signal<boolean>(false);
  protected isShirt = computed(() => this.customizationType().toLowerCase().includes('shirt'));
  protected activeCategory = signal<string | null>(null);
  protected selectedSubFabricId = signal<number | null>(null);
  protected fabricMenuOpen = signal<boolean>(true);
  protected styleMenuOpen = signal<boolean>(false);
  protected contrastMenuOpen = signal<boolean>(false);
  protected shirtViewSide = signal<'front' | 'back'>('front');
  protected meshListVisible = signal<boolean>(false);
  protected sidebarOpen = signal<boolean>(false);
  protected contrastOptions = signal<any[]>([]);
  protected buttonOptions = signal<any[]>([]);
  protected threadOptions = signal<any[]>([]);
  // when user selects a contrast category we only show options for that key
  protected filteredContrastOptions = computed(() => {
    const cat = this.activeCategory();
    console.log("cat",cat);
    
    // show all when no category or when the category is contrast/buttons/thread (handled separately)
    if (!cat || cat === 'contrast' || cat === 'buttons' || cat === 'thread') {
      return this.contrastOptions();
    }
    return this.contrastOptions().filter((c) => c.key === cat);
  });
  protected selectedContrasts = signal<{ [key: string]: { fabric: Fabric | null; checked: boolean } }>({});
  protected selectedButton = signal<any | null>(null);
  protected selectedThread = signal<any | null>(null);
  protected openedOption = signal<string | null>(null);
  /** Dev-only: show mesh visibility checkboxes (enabled when not in production) */
  protected isDev = !environment.production;
  private styleMeshes: { [slotKey: string]: THREE.Group } = {};
  private styleMeshCategoryBySlot: { [slotKey: string]: string } = {};
  private selectedMeshesByStyle: { [styleCategory: string]: string[] } = {};
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private model!: THREE.Group;
  private animationId: number = 0;
  private mixer?: THREE.AnimationMixer;
  private clock = new THREE.Clock();
  private imgBase = environment.panoramaImageBasePath;
  private readonly cameraRadius = 1.5; // Reduced from 2.2 to bring camera closer
  private readonly cameraHeight = 0.2;
  private readonly cameraMinDistance = 0.8; // Reduced from 1.1 to allow closer zoom
  private readonly cameraMaxDistance = 2.5; // Increased from 1.8 for more flexibility
  private readonly cameraMinPolarAngle = Math.PI / 8;
  private readonly cameraMaxPolarAngle = Math.PI / 2;
  private readonly frontViewAngle = 0;
  private readonly backViewAngle = Math.PI;

  /** Maps style category to view position. Categories not in map default to 'front'. */
  private static readonly STYLE_TO_VIEW_POSITION: Record<string, 'front' | 'back'> = {
    cuffs: 'back',
    back: 'back',
    vent: 'back',
  };

  /** Maps style category to custom angle in degrees. Takes priority over STYLE_TO_VIEW_POSITION. */
  private static readonly STYLE_TO_CUSTOM_ANGLE: Record<string, number> = {
    pocket: 65, // Only rotates for pants, not shirts
<<<<<<< HEAD
=======
    sleeve: 145, // Only rotates for jackets
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
  };

  private cameraTransition?: {
    startAngle: number;
    deltaAngle: number;
    duration: number;
    startTime: number;
    radius: number;
    startHeight: number;
  };

  // For displaying details and UI control
  meshesInfo: any[] = [];
  blendShapes: { meshName: string; shapeName: string; index: number; value: number }[] = [];
  isLoading: boolean = true;
  protected isFabricLoading = signal<boolean>(false);
  ngOnInit(): void {
    console.log(this.isDev);
  }
  protected goBackToShowroom(): void {
    sessionStorage.removeItem('fromCustomization');
    this.showroomState.setPendingHotspot('Hotspot01');
    this.router.navigate(['/']);
  }

  protected toggleMeshList(): void {
    this.meshListVisible.update((visible) => !visible);
  }

  protected toggleSidebar(): void {
    this.sidebarOpen.set(!this.sidebarOpen());
  }

  switchTab(tab: 'fabric' | 'style' | 'contrast' | 'measurements'): void {
    this.activeTab.set(tab);
    // clear active category/sub-selection when switching main tab
    this.activeCategory.set(null);
    this.selectedSubFabricId.set(null);
  }

  protected setDefaultCategory(category: string = 'solid'): void {
    this.activeCategory.set(category);
  }

<<<<<<< HEAD
  /**
   * Choose a starting contrast category when the contrast tab is opened or data loads.
   */
  protected setDefaultContrastCategory(cat:string = 'button'): void {
    const first = cat;
    if (first) {
      this.activeCategory.set(first);
    }
  }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
  protected isCategoryMatch(category: string, shouldMatch = true): boolean {
    const isMatch = this.activeCategory() === category;
    return shouldMatch ? isMatch : !isMatch;
  }

  // Open a top-level category and show its subcategory list in the sidebar
  protected openCategory(category: string): void {
    // ensure any open contrast panel is closed when changing categories
    this.openedOption.set(null);
    this.activeCategory.set(category);

    // fabric categories
    if (category === 'fabric' || category === 'solid' || category === 'pattern') {
      this.activeTab.set('fabric');
      this.fabricMenuOpen.set(true);
      this.styleMenuOpen.set(false);
      this.contrastMenuOpen.set(false);
    } else if (
      // contrast categories include dynamic keys plus 'buttons' and 'thread'
      category === 'buttons' ||
      category === 'thread' ||
      category === 'contrast' || category === 'monogram') {
      this.activeTab.set('contrast');
      this.contrastMenuOpen.set(true);
      this.styleMenuOpen.set(false);
      this.fabricMenuOpen.set(false);
    } else {
      // style category
      this.activeTab.set('style');
      this.styleMenuOpen.set(true);
      this.fabricMenuOpen.set(false);
<<<<<<< HEAD
      this.contrastMenuOpen.set(false);
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669

      // Check if this category has a custom angle
      const customAngle = this.getCustomAngleForStyle(category);
      if (customAngle !== null) {
        const angleInRadians = (customAngle * Math.PI) / 180;
        this.startCameraTransition(angleInRadians);
      } else {
        this.setShirtViewSide(this.getViewPositionForStyle(category));
      }
    }
  }

  // Toggle the Fabric sidebar menu open/closed (adds/removes `show` class)
  protected toggleFabricMenu(): void {
    this.fabricMenuOpen.set(!this.fabricMenuOpen());
    // If toggling fabric menu open, close style menu
    if (this.fabricMenuOpen()) {
      this.styleMenuOpen.set(false);
      this.activeTab.set('fabric');
    }

    this.setShirtViewSide('front');
  }

  protected toggleStyleMenu(): void {
    this.styleMenuOpen.set(!this.styleMenuOpen());
    // ensure other menus are closed when toggling
    if (this.styleMenuOpen()) {
      this.fabricMenuOpen.set(false);
      this.contrastMenuOpen.set(false);
      this.activeTab.set('style');
      const category = this.activeCategory();
      this.setShirtViewSide(category ? this.getViewPositionForStyle(category) : 'front');
    }
  }

  protected toggleContrastMenu(): void {
    this.contrastMenuOpen.set(!this.contrastMenuOpen());
    if (this.contrastMenuOpen()) {
      this.fabricMenuOpen.set(false);
      this.styleMenuOpen.set(false);
      this.activeTab.set('contrast');
      
      const category = this.activeCategory();
      this.setDefaultContrastCategory(category ? this.getViewPositionForStyle(category) : 'front');
    }
  }

  // Select a fabric from the sidebar subcategory list and show its products
  protected selectFabricSub(fabric: Fabric): void {
    if (!fabric) return;
    this.selectedSubFabricId.set((fabric.id as any) || null);
    // Also set as currently selected fabric for compatibility with existing logic
    this.selectedFabric.set(fabric);
    // Show the product listing area (ensure main content is visible)
    this.activeTab.set('fabric');
  }

  toggleMeshPicker(): void {
    this.meshPickerActive.set(!this.meshPickerActive());
  }

  ngAfterViewInit(): void {
    // Save flag that we're on customization page
    sessionStorage.setItem('fromCustomization', 'true');

    // Handle browser back button to go to Hotspot02
    const handlePopState = () => {
      if (sessionStorage.getItem('fromCustomization') === 'true') {
        sessionStorage.removeItem('fromCustomization');
        this.showroomState.setPendingHotspot('Hotspot02');
        this.router.navigate(['/']);
      }
    };

    window.addEventListener('popstate', handlePopState);
    (this as any)._popstateHandler = handlePopState;

    // Get customization type from route parameter
    this.route.params.subscribe((params) => {
      const type = params['type'] || 'shirt';
      this.customizationType.set(type);

      // Fetch garment data from API
      this.loadGarmentData(type);
    });

    // Use setTimeout to avoid blocking the UI thread
    setTimeout(() => {
      this.initThreeJS();
    }, 100);
  }

  private loadGarmentData(type: string): void {
    this.isLoading = true;
    this.garmentService.getGarmentByType(type).subscribe({
      next: (response) => {
        if (response.data && response.data.length > 0) {
          const data = response.data[0];
          this.garmentData.set(data);
          this.solidFabrics.set(data.fabrics.solids || []);
          this.patternFabrics.set(data.fabrics.patterns || []);
          this.styles.set(data.styles || {});
          this.initializeDefaultStyles(data.styles || {});
          
          // Initialize contrast data
          if (data.color_contrast) {
            this.color_contrast.set(data.color_contrast || {});
            this.contrastOptions.set(data.color_contrast.contrast || []);
            this.buttonOptions.set(data.color_contrast.buttons || []);
            this.threadOptions.set(data.color_contrast.thread || []);
            this.initializeContrastState();
            // pick a default subcategory so UI shows something sensible
            this.setDefaultContrastCategory();
          }

<<<<<<< HEAD
          // Auto-select the first available fabric (solid preferred, else pattern)
          const defaultFabric =
            (data.fabrics.solids && data.fabrics.solids.length > 0
              ? data.fabrics.solids[0]
              : data.fabrics.patterns && data.fabrics.patterns.length > 0
              ? data.fabrics.patterns[0]
              : null) as Fabric | null;

          if (defaultFabric) {
            this.selectedFabric.set(defaultFabric);
            this.setDefaultCategory(
              data.fabrics.solids && data.fabrics.solids.length > 0 ? 'solid' : 'pattern',
            );
          } else {
            this.selectedFabric.set(null);
            this.setDefaultCategory('solid');
          }

=======
          // Initialize contrast data
          if (data.color_contrast) {
            this.contrastOptions.set(data.color_contrast.contrast || []);
            this.buttonOptions.set(data.color_contrast.buttons || []);
            this.threadOptions.set(data.color_contrast.thread || []);
            this.initializeContrastState();
          }

          // Do not auto-select a fabric on initial load — start with no selection
          this.selectedFabric.set(null);

          // Default the sidebar to show Solid Colors on first load
          this.setDefaultCategory('solid');
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          this.activeTab.set('fabric');

          // Use the original mesh URL directly
          const meshPath = data.garment_type.mesh_path;

          // Load the 3D model
          this.loadModel(meshPath);
        }
      },
      error: () => {
        this.isLoading = false;
        // Fallback to default model if API fails
        this.loadModel(`${this.imgBase}images/model-view.glb`);
      },
    });
  }

  // Build complete mesh URL from style object
  private buildCompleteMeshUrl(style: Style): string {
    let meshUrl = style.mesh_url;

    // If mesh_url is incomplete (just /storage or /storage/), construct the proper path
    if (
      !meshUrl ||
      meshUrl === '/storage' ||
      meshUrl === '/storage/' ||
      !meshUrl.includes('.glb')
    ) {
      // Construct full URL using style key and id
      // Pattern: https://store360.24livehost.com/storage/meshes/[key]-[id].glb
      const styleKey = style.key || style.name?.toLowerCase().replace(/\s+/g, '-');
      meshUrl = `https://store360.24livehost.com/storage/meshes/${styleKey}-${style.id}.glb`;
    }

    // Return the original URL without proxy conversion
    return meshUrl;
  }

  ngOnDestroy(): void {
    // Clear customization flag
    sessionStorage.removeItem('fromCustomization');

    // Remove popstate listener
    if ((this as any)._popstateHandler) {
      window.removeEventListener('popstate', (this as any)._popstateHandler);
    }

    if (this.animationId) cancelAnimationFrame(this.animationId);
    if (this.renderer) this.renderer.dispose();
  }

  private initThreeJS(): void {
    const container = document.getElementById('model-container');
    if (!container) return;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = null; // Transparent background

    // Load environment texture for lighting and reflections only (not visible as background)
    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(`${this.imgBase}images/studio_small_09.jpg`, (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      (texture as any).encoding = THREE.sRGBEncoding;
      // Only set environment for lighting/reflections, not background
      this.scene.environment = texture;
      // Lower environment contribution for accurate solid colors
      (this.scene as any).environmentIntensity = 0.4;
    });

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      100, // Reduced FOV from 42 to make model appear larger
      container.clientWidth / container.clientHeight,
      0.1,
      1000,
    );
    this.camera.position.set(0, 0.3, 1.5); // Moved camera closer and adjusted height

    // Renderer with PBR settings
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: true, // Enable alpha channel for transparency
    });
    // Clear with alpha to ensure transparency works
    this.renderer.setClearColor(0x000000, 0); // Clear color with 0 opacity
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    (this.renderer as any).outputEncoding = THREE.sRGBEncoding;
    container.appendChild(this.renderer.domElement);
    // Remove outline from canvas
    this.renderer.domElement.style.outline = 'none';
 
    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = this.cameraMinDistance;
    this.controls.maxDistance = this.cameraMaxDistance;
    this.controls.minPolarAngle = this.cameraMinPolarAngle;
    this.controls.maxPolarAngle = this.cameraMaxPolarAngle;
    this.controls.enablePan = false;

    // Add click listener for mesh picking
    this.renderer.domElement.addEventListener('click', (event) => this.onCanvasClick(event));

    // Studio-style lighting for better visibility
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambientLight);

    // Key light
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.8);
    keyLight.position.set(5, 5, 5);
    this.scene.add(keyLight);

    // Fill light
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.4);
    fillLight.position.set(-5, 3, 2);
    this.scene.add(fillLight);

    // Back light
    const backLight = new THREE.DirectionalLight(0xffffff, 0.25);
    backLight.position.set(0, 3, -5);
    this.scene.add(backLight);

    window.addEventListener('resize', () => this.onWindowResize());
  }

  private loadModel(modelPath: string): void {
    console.log('🔄 Loading model from:', modelPath);
    const loader = new GLTFLoader();

    loader.load(
      modelPath,
      (gltf) => {
        console.log('✅ Model loaded successfully:', gltf);

        // Remove old model if exists
        if (this.model) {
          this.scene.remove(this.model);
        }

        this.model = gltf.scene;
        console.log('📦 Model scene:', this.model);

        // Scale up the model to make it appear larger
        const box = new THREE.Box3().setFromObject(this.model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        console.log('📏 Model dimensions:', { size, maxDim });

        // Scale model so its largest dimension is about 2 units
        const scale = maxDim > 0 ? 2.5 / maxDim : 1;
        this.model.scale.set(scale, scale, scale); // Fixed: use scale for all axes
        console.log('🔧 Applied scale:', scale);

        // Optimize model materials for better performance
        this.model.traverse((child: any) => {
          if (child.isMesh) {
            // Enable frustum culling
            child.frustumCulled = true;

            // Ensure materials are visible
            if (child.material) {
              child.material.needsUpdate = true;
              child.material.side = THREE.DoubleSide;
              // Make sure the mesh is visible
              child.visible = true;
            }
            // console.log('🎨 Mesh found:', child.name, 'visible:', child.visible);
          }
        });

        this.scene.add(this.model);
        console.log('➕ Model added to scene, children count:', this.model.children.length);

        // List all mesh names in the loaded GLB
        const meshNames: string[] = [];
        const cuffMeshesToCheck = [
          'Cuffs_2_Button_1_0',
          'Cuffs_2_Button_2_1',
          'Cuffs_1_Button_1_0',
          'Cuffs_1_Button_2_1',
          'Cuffs_French_Button_1_0',
          'Cuffs_French_Button_2_1',
          'Cuffs_Round_1_0',
          'Cuffs_Round_2_1',
          'Cuffs_Square_1_0',
          'Cuffs_Square_2_1',
          'Cuffs_Angle_1_0',
          'Cuffs_Angle_2_1',
          'Cuffs_Round_1_0',
          'Cuffs_Round_2_1',
          'Cuffs_French_Round_1_0',
          'Cuffs_French_Round_2_1',
          'Cuffs_French_Square_1_0',
          'Cuffs_French_Square_2_1',
          'Cuffs_French_Angle_1_0',
          'Cuffs_French_Angle_2_1',
        ];
        const cuffVisibilityStatus: { [key: string]: boolean } = {};

        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            meshNames.push(child.name);
            // Check visibility of cuff meshes
            if (cuffMeshesToCheck.includes(child.name)) {
              cuffVisibilityStatus[child.name] = child.visible;
            }
          }
        });

        // Hide any mesh whose name starts with "cuff" (case-insensitive)
        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            const nameLower = child.name.toLowerCase();
            if (nameLower.startsWith('cuff')) {
              child.visible = false;
              // reflect change in cuffVisibilityStatus for logging
              cuffVisibilityStatus[child.name] = false;
            }
          }
        });

        meshNames.forEach((name, index) => { });

        // Show cuff mesh visibility status

        Object.keys(cuffVisibilityStatus).forEach((meshName) => {
          const status = cuffVisibilityStatus[meshName];
          const icon = status ? '✓ Visible' : '✗ Hidden';
        });

        // Center the model, set control target, and ensure default zoom
        this.centerModel();
        this.setDefaultCameraZoom();

        // Reset UV tiling to default before applying any fabric
        this.uvTilingX.set(10);
        this.uvTilingY.set(10);

        // Apply selected fabric if available
        if (this.selectedFabric()) {
          this.applyFabric(this.selectedFabric()!);
        }

        // Reapply any stored style selections now that the model is present
        this.reapplyStoredStyles();

        // Analyze model in next frame to avoid blocking
        requestAnimationFrame(() => {
          this.analyzeModel(this.model);
          this.isLoading = false;
        });

        // Start animation if not already running
        if (!this.animationId) {
          this.animate();
        }
      },
      undefined,
      () => {
        this.isLoading = false;
      },
    );
  }

  private centerModel(): void {
    // Calculate bounding box
    const box = new THREE.Box3().setFromObject(this.model);
    const center = box.getCenter(new THREE.Vector3());

    // Move model so its center is at world origin
    this.model.position.sub(center);

    // Set controls target to world origin (0, 0, 0)
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  private setDefaultCameraZoom(): void {
    if (!this.camera) return;
    const clampedDistance = THREE.MathUtils.clamp(
      this.cameraRadius,
      this.cameraMinDistance,
      this.cameraMaxDistance,
    );
    this.updateCameraPosition(this.frontViewAngle, clampedDistance, this.cameraHeight);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  private analyzeModel(model: THREE.Group): void {
    let meshCount = 0;
    const allMeshNames: string[] = [];
    const allBlendShapeNames: string[] = [];

    model.traverse((child: any) => {
      if (child.isMesh) {
        meshCount++;
        const material = child.material;
        const shaderType = material.type || 'Unknown';
        const meshName = child.name || `Mesh_${meshCount}`;

        // Add mesh name to array
        if (!allMeshNames.includes(meshName)) {
          allMeshNames.push(meshName);
        }

        // Store mesh info (limit to avoid memory issues)
        if (this.meshesInfo.length < 50) {
          this.meshesInfo.push({
            name: meshName,
            shader: shaderType,
          });
        }

        // Detect BlendShapes (Morph Targets)
        if (child.morphTargetInfluences && child.morphTargetDictionary) {
          const dict = child.morphTargetDictionary;
          Object.keys(dict).forEach((shapeName) => {
            this.blendShapes.push({
              meshName: meshName,
              shapeName,
              index: dict[shapeName],
              value: 0,
            });
            // Add to array for debugging output
            if (!allBlendShapeNames.includes(shapeName)) {
              allBlendShapeNames.push(shapeName);
            }
          });
        }
      }
    });
    // Build/refresh the mesh list for UI
    this.rebuildMeshList();
  }

  // 🔄 Toggle blendshape between 0 and 1
  toggleBlendShape(meshName: string, index: number, isChecked: boolean): void {
    if (!this.model) return;

    const value = isChecked ? 1 : 0;
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name === meshName && child.morphTargetInfluences) {
        child.morphTargetInfluences[index] = value;
      }
    });

    // Update the stored value for UI binding
    const blendShape = this.blendShapes.find((b) => b.meshName === meshName && b.index === index);
    if (blendShape) {
      blendShape.value = value;
    }
  }

  // Set mesh visibility explicitly (used by UI toggles)
  protected setMeshVisibility(meshName: string, isVisible: boolean): void {
    if (!meshName || !this.model) return;

    let found = false;
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name && child.name === meshName) {
        child.visible = !!isVisible;
        found = true;
      }
    });

    if (!found) {
      console.warn(`setMeshVisibility: mesh not found -> ${meshName}`);
    }

    // Refresh the UI list after change
    this.rebuildMeshList();
  }

  // Rebuild `meshesInfo` array from the current model state
  protected rebuildMeshList(): void {
    this.meshesInfo = [];
    if (!this.model) return;

    let idx = 0;
    this.model.traverse((child: any) => {
      if (child.isMesh) {
        idx++;
        const meshName = child.name || `Mesh_${idx}`;
        const shaderType = child.material ? child.material.type || 'Unknown' : 'Unknown';
        this.meshesInfo.push({ name: meshName, visible: !!child.visible, shader: shaderType });
      }
    });

    this.meshesInfo = this.meshesInfo.slice().sort((a, b) => a.name.localeCompare(b.name));
  }

  private animate(timestamp?: number): void {
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));

    if (this.controls) {
      this.controls.update();
    }

    if (this.mixer) {
      this.mixer.update(this.clock.getDelta());
    }

    this.updateCameraTransition(timestamp);

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private onWindowResize(): void {
    const container = document.getElementById('model-container');
    if (!container) return;
    // Ensure container has proper dimensions
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private onCanvasClick(event: MouseEvent): void {
    if (!this.meshPickerActive()) return;

    const container = document.getElementById('model-container');
    if (!container) return;

    const rect = container.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.model.children, true);

    if (intersects.length > 0) {
      const clickedMesh = intersects[0].object as any;

      // Highlight clicked mesh with random color
      if (clickedMesh.material) {
        const randomColor = new THREE.Color(Math.random(), Math.random(), Math.random());
        clickedMesh.material.color = randomColor;
        clickedMesh.material.needsUpdate = true;
      }
    }
  }

  /**
   * Returns true if fabric (color/pattern) should be applied to this mesh.
   * Per API: fabric applies only to material mt keys where allowed_flags[mt_key] === true.
   * When allowed_flags is empty/undefined, applies to all meshes (backward compatibility).
   */
  private shouldApplyFabricToMesh(child: any, fabric: Fabric): boolean {
    const flags = fabric.allowed_flags;
    if (!flags || Object.keys(flags).length === 0) {
      return true;
    }
    const allowedKeys = Object.keys(flags).filter((k) => flags[k] === true);
    if (allowedKeys.length === 0) {
      return false;
    }
    const meshName = (child.name || '').toLowerCase().replace(/[-_]/g, '');
    const materialName = (child.material?.name || '').toLowerCase().replace(/[-_]/g, '');
    const combined = meshName + '|' + materialName;
    return allowedKeys.some((key) => {
      const nk = key.toLowerCase().replace(/[-_]/g, '');
      return combined.includes(nk) || meshName.includes(nk) || materialName.includes(nk);
    });
  }

  // Apply fabric to the model
  protected applyFabric(fabric: Fabric): void {
    if (!this.model) {
      this.selectedFabric.set(fabric);
      return;
    }

    this.selectedFabric.set(fabric);

    // Adjust tone mapping exposure based on fabric type
    if (fabric.color_code && !fabric.pattern_image) {
      // Solid color - use moderate exposure for accurate color representation
      this.renderer.toneMappingExposure = 0.75;
    } else {
      // Pattern/texture - use higher exposure for better visibility
      this.renderer.toneMappingExposure = 1.2;
    }

    // Show tiling controls only for patterns
    if (fabric.pattern_image) {
      this.showTilingControls.set(true);
      // Reset to fabric's default tiling but enforce minimum of 10
      const defaultTiling = Math.max(fabric.tiling ?? 10, 10);
      this.uvTilingX.set(defaultTiling);
      this.uvTilingY.set(defaultTiling);
    } else {
      this.showTilingControls.set(false);
    }

    // Apply allowed flags if fabric has them
    if (fabric.allowed_flags && Object.keys(fabric.allowed_flags).length > 0) {
      this.applyAllowedFlags(fabric.allowed_flags);
    }

    const textureLoader = new THREE.TextureLoader();

    let loadingCount = 0;
    let loadedCount = 0;

    // Count meshes that need texture loading (only mt keys where allowed_flags allows)
    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && fabric.pattern_image && this.shouldApplyFabricToMesh(child, fabric)) {
        loadingCount++;
      }
    });

    // If no textures to load (solid color only), turn off loading immediately
    if (loadingCount === 0) {
      this.isFabricLoading.set(false);
    }

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        // If fabric has a pattern image, load it as texture
        if (fabric.pattern_image) {
          const textureUrl = fabric.pattern_image;
          textureLoader.load(
            textureUrl,
            (texture) => {
              // Configure texture
              texture.wrapS = THREE.RepeatWrapping;
              texture.wrapT = THREE.RepeatWrapping;
              texture.repeat.set(this.uvTilingX(), this.uvTilingY());
              (texture as any).encoding = THREE.sRGBEncoding;

              // Apply texture to material
              if (child.material.map) {
                child.material.map.dispose();
              }
              child.material.map = texture;

              // Reset color to white so texture shows properly
              child.material.color = new THREE.Color(0xffffff);
              // Make material transparent
              child.material.transparent = true;
              child.material.opacity = 1.0; // Adjust this value (0.0 = fully transparent, 1.0 = fully opaque)
              child.material.needsUpdate = true;

              // Track loading completion
              loadedCount++;
              if (loadedCount === loadingCount) {
                this.isFabricLoading.set(false);
              }
            },
            undefined,
            (error) => {
              console.error('Error loading texture:', error);
              loadedCount++;
              if (loadedCount === loadingCount) {
                this.isFabricLoading.set(false);
              }
            },
          );
        }
        // If fabric has only color code, apply solid color
        else if (fabric.color_code) {
          const materials: THREE.Material[] = (
            Array.isArray(child.material) ? child.material : [child.material]
          ) as THREE.Material[];
          const colorCode = fabric.color_code as string;

          materials.forEach((material: THREE.Material) => {
            if (!material) return;

            const materialAny = material as any;
            if (materialAny.map) {
              materialAny.map.dispose();
              materialAny.map = null;
            }

            this.applySolidFabricColor(materialAny, colorCode, child.name || 'model');
          });
        }
      }
    });

    // Also apply fabric to all loaded style meshes
    Object.values(this.styleMeshes).forEach((styleMesh) => {
      this.applyFabricToMesh(styleMesh, fabric);
    });
  }

  // Select fabric from UI
  protected selectFabric(fabric: Fabric): void {
    // Ensure center grid is showing the correct category for this fabric
    const solids = this.solidFabrics();
    const patterns = this.patternFabrics();
    if (solids.find((s) => s.id === fabric.id)) {
      this.setDefaultCategory('solid');
    } else if (patterns.find((p) => p.id === fabric.id)) {
      this.setDefaultCategory('pattern');
    }

    this.isFabricLoading.set(true);
    this.applyFabric(fabric);
  }

  // Apply style mesh
  protected applyStyle(styleKey: string, style: Style, shouldRotate = true): void {
    if (!this.model) {
      return;
    }

    const normalizedStyleCategory = this.normalizeStyleCategory(styleKey);
    const previousCategoryMeshes = normalizedStyleCategory
      ? [...(this.selectedMeshesByStyle[normalizedStyleCategory] ?? [])]
      : [];

    const currentStyles = this.selectedStyles();

    // Ensure previous option in the same category is turned off before applying new one
    const previousStyle = currentStyles[styleKey];
    if (previousStyle && previousStyle.id !== style.id && previousStyle.style_flags) {
      const previousStyleResetFlags: { [key: string]: boolean } = {};
      Object.keys(previousStyle.style_flags).forEach((flagKey) => {
        if (previousStyle.style_flags?.[flagKey] === true) {
          previousStyleResetFlags[flagKey] = false;
        }
      });

      if (Object.keys(previousStyleResetFlags).length > 0) {
        this.applyStyleFlags(previousStyleResetFlags, styleKey);
      }
    }

    this.selectedStyles.set({ ...currentStyles, [styleKey]: style });

    // mesh visibility will be entirely handled via API flags in applyStyleFlags
    // (no hardcoded mapping here).  Flags are applied further down in this
    // method after handling special cases like cuffs.

    // Auto-select Normal/Straight when With Cuff is selected
    if (this.isCuffCategory(styleKey) && style.name === 'With Cuff') {
      const allStyles = this.styles();
      const styleOptions = allStyles['Style'];
      if (styleOptions) {
        const normalStraight = styleOptions.find((s) => s.name === 'Normal/Straight');
        if (normalStraight) {
          // Update selected styles
          const updatedStyles = { ...currentStyles, [styleKey]: style, Style: normalStraight };
          this.selectedStyles.set(updatedStyles);
          // Apply the Normal/Straight style
          this.applyStyle('Style', normalStraight, false);
        }
      }
      // Ensure cuff-specific flags show cuff meshes (e.g., Cuff_Narrow)
      try {
        const flags = style.style_flags ? { ...style.style_flags } : {};
        // If the API didn't set Cuff_Narrow, enable it when With Cuff is selected
        if (!flags['Cuff_Narrow']) {
          flags['Cuff_Narrow'] = true;
        }
        // Apply these flags scoped to the selected cuff category so meshes update accordingly
        this.applyStyleFlags(flags, styleKey);
      } catch (err) {
        console.warn('Failed to apply cuff flags for With Cuff:', err);
      }
    }
    // Handle sleeve variations: treat 'Short' or 'Half' as short sleeve and hide cuffs,
    // and 'Long' as long sleeve to show cuffs. Matching is case-insensitive and substring-based.
    if (this.isSleeveCategory(styleKey) && style && style.name) {
      const nameLower = (style.name || '').toLowerCase();
      const isShort = /short|half/.test(nameLower);
      const isLong = /long/.test(nameLower);

      // Update signal used by template to hide cuff options when sleeve is short
      this.sleeveIsShort.set(!!isShort);
      const cuffMeshNames = [
        'Cuffs_2_Button_1_0',
        'Cuffs_2_Button_2_1',
        'Cuffs_1_Button_1_0',
        'Cuffs_1_Button_2_1',
        'Cuffs_French_Button_1_0',
        'Cuffs_French_Button_2_1',
        'Cuffs_Round_1_0',
        'Cuffs_Round_2_1',
        'Cuffs_Square_1_0',
        'Cuffs_Square_2_1',
        'Cuffs_Angle_1_0',
        'Cuffs_Angle_2_1',
        'Cuffs_Round_1_0',
        'Cuffs_Round_2_1',
        'Cuffs_French_Round_1_0',
        'Cuffs_French_Round_2_1',
        'Cuffs_French_Square_1_0',
        'Cuffs_French_Square_2_1',
        'Cuffs_French_Angle_1_0',
        'Cuffs_French_Angle_2_1',
      ];

      if (isShort) {
        // Hide cuff meshes
        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            if (cuffMeshNames.includes(child.name)) {
              child.visible = false;
            }
          }
        });

        // Remove any loaded cuff style meshes
        Object.keys(this.styleMeshes)
          .filter((slotKey) => this.normalizeStyleCategory(slotKey).includes('cuff'))
          .forEach((slotKey) => this.removeStyleMeshBySlot(slotKey));

        this.cuffVisible.set(false);
        // Update mesh list UI
        this.rebuildMeshList();
      }

      if (isLong) {
        // Show cuff meshes
        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            if (cuffMeshNames.includes(child.name)) {
              child.visible = true;
            }
          }
        });

        this.cuffVisible.set(true);
        // Update mesh list UI
        this.rebuildMeshList();
      }
    }

    if (shouldRotate) {
      // Check if this style has a custom angle
      const customAngle = this.getCustomAngleForStyle(styleKey);
      if (customAngle !== null) {
        const angleInRadians = (customAngle * Math.PI) / 180;
        this.startCameraTransition(angleInRadians);
      } else {
        const viewPosition = this.getViewPositionForStyle(styleKey);
        viewPosition === 'back' ? this.focusBackView() : this.focusFrontView();
      }
    }

    // Apply style flags to show/hide mesh parts using blend shapes
    if (style.style_flags) {
      this.applyStyleFlags(style.style_flags, styleKey);
    }

<<<<<<< HEAD
    // Preserve visual elements from OTHER categories while avoiding re-showing meshes
    // belonging to the previous option in this category.  Pass the old meshes so only
    // they are blocked, not the entire category.
    this.applyAccumulatedStyleFlags(styleKey, previousCategoryMeshes);
=======
    // Preserve all previously selected styles' flags by reapplying accumulated TRUE flags
    this.applyAccumulatedStyleFlags();
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669

    // Keep only current option meshes active for this style category.
    // If a stale mesh is still referenced by another category, keep it visible.
    if (normalizedStyleCategory && previousCategoryMeshes.length > 0) {
      const currentCategoryMeshes = new Set(
        this.selectedMeshesByStyle[normalizedStyleCategory] ?? [],
      );

      const staleMeshes = previousCategoryMeshes.filter(
        (meshName) => !currentCategoryMeshes.has(meshName),
      );

      const activeByOtherCategories = new Set<string>();
      Object.keys(this.selectedMeshesByStyle)
        .filter((category) => category !== normalizedStyleCategory)
        .forEach((category) => {
          (this.selectedMeshesByStyle[category] ?? []).forEach((meshName) => {
            activeByOtherCategories.add(meshName);
          });
        });

      if (staleMeshes.length > 0) {
        this.model.traverse((child: any) => {
          if (child.isMesh && child.name && staleMeshes.includes(child.name)) {
            if (!activeByOtherCategories.has(child.name)) {
              child.visible = false;
            }
          }
        });
        this.rebuildMeshList();
      }
    }

    this.enforceCuffButtonVisibility(styleKey, style);
    this.enforceSleeveVariantVisibility(styleKey, style);
    this.enforceCollarVariantVisibility(styleKey, style);

    const meshUrl = this.buildCompleteMeshUrl(style);
    const slotKey = style.slot_key || styleKey;
    const normalizedCategory = this.normalizeStyleCategory(styleKey);

    this.removeStyleMeshesByCategory(styleKey, slotKey);

    // Check if mesh_url is valid (not just base storage URL)
    const hasValidMeshUrl =
      meshUrl && meshUrl !== '/storage' && meshUrl !== '/storage/' && meshUrl.includes('.glb');

    if (!hasValidMeshUrl) {
      // Remove any existing mesh from this slot
      this.removeStyleMeshBySlot(slotKey);

      return;
    }

<<<<<<< HEAD
    // const loader = new GLTFLoader();
    // loader.load(
    //   meshUrl,
    //   (gltf) => {
    //     const latestSelected = this.selectedStyles()[styleKey];
    //     if (!latestSelected || latestSelected.id !== style.id) {
    //       gltf.scene.traverse((child: any) => {
    //         if (child.geometry) child.geometry.dispose();
    //         if (child.material) {
    //           if (Array.isArray(child.material)) {
    //             child.material.forEach((mat: any) => mat.dispose());
    //           } else {
    //             child.material.dispose();
    //           }
    //         }
    //       });
    //       return;
    //     }

    //     this.removeStyleMeshesByCategory(styleKey, slotKey);
=======
    const loader = new GLTFLoader();
    loader.load(
      meshUrl,
      (gltf) => {
        const latestSelected = this.selectedStyles()[styleKey];
        if (!latestSelected || latestSelected.id !== style.id) {
          gltf.scene.traverse((child: any) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
              if (Array.isArray(child.material)) {
                child.material.forEach((mat: any) => mat.dispose());
              } else {
                child.material.dispose();
              }
            }
          });
          return;
        }

        this.removeStyleMeshesByCategory(styleKey, slotKey);

        // Remove previous mesh from this slot if exists
        this.removeStyleMeshBySlot(slotKey);

        // Add new style mesh
        const styleMesh = gltf.scene;
        this.styleMeshes[slotKey] = styleMesh;
        this.styleMeshCategoryBySlot[slotKey] = normalizedCategory;
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669

    //     // Remove previous mesh from this slot if exists
    //     this.removeStyleMeshBySlot(slotKey);

<<<<<<< HEAD
    //     // Add new style mesh
    //     const styleMesh = gltf.scene;
    //     this.styleMeshes[slotKey] = styleMesh;
    //     this.styleMeshCategoryBySlot[slotKey] = normalizedCategory;

    //     // Apply current fabric to the new mesh
    //     const currentFabric = this.selectedFabric();
    //     if (currentFabric) {
    //       this.applyFabricToMesh(styleMesh, currentFabric);
    //     }

    //     this.model.add(styleMesh);
    //     this.enforceCuffButtonVisibility(styleKey, style);
    //     this.enforceSleeveVariantVisibility(styleKey, style);
    //     this.enforceCollarVariantVisibility(styleKey, style);
    //   },
    //   undefined,
    //   (error) => {
    //     console.error(`Failed to load mesh for style "${style.name}" from URL: ${meshUrl}`, error);
    //   },
    // );
=======
        this.model.add(styleMesh);
        this.enforceCuffButtonVisibility(styleKey, style);
        this.enforceSleeveVariantVisibility(styleKey, style);
        this.enforceCollarVariantVisibility(styleKey, style);
      },
      undefined,
      (error) => {
        console.error(`Failed to load mesh for style "${style.name}" from URL: ${meshUrl}`, error);
      },
    );
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
  }

  // Helper method to apply fabric to a specific mesh (only mt keys allowed by fabric.allowed_flags)
  private applyFabricToMesh(mesh: THREE.Group, fabric: Fabric): void {
    const textureLoader = new THREE.TextureLoader();

    mesh.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        // If fabric has a pattern image, load it as texture
        if (fabric.pattern_image) {
          const textureUrl = fabric.pattern_image;
          textureLoader.load(textureUrl, (texture) => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(this.uvTilingX(), this.uvTilingY());
            (texture as any).encoding = THREE.sRGBEncoding;

            if (child.material.map) {
              child.material.map.dispose();
            }
            child.material.map = texture;
            child.material.color = new THREE.Color(0xffffff);
            // Make material transparent
            child.material.transparent = true;
            child.material.opacity = 1.0; // Adjust this value (0.0 = fully transparent, 1.0 = fully opaque)
            child.material.needsUpdate = true;
          });
        }
        // If fabric has only color code, apply solid color
        else if (fabric.color_code) {
          const materials: THREE.Material[] = (
            Array.isArray(child.material) ? child.material : [child.material]
          ) as THREE.Material[];
          const colorCode = fabric.color_code as string;

          materials.forEach((material: THREE.Material) => {
            if (!material) return;

            const materialAny = material as any;
            if (materialAny.map) {
              materialAny.map.dispose();
              materialAny.map = null;
            }

            this.applySolidFabricColor(materialAny, colorCode, child.name || 'style');
          });
        }
      }
    });
  }

  private applySolidFabricColor(material: THREE.Material, colorHex: string, context: string): void {
    void context;
    const srgbColor = new THREE.Color(colorHex);
    const linearColor = srgbColor.clone().convertSRGBToLinear();
    const materialAny = material as any;

    if (materialAny.color) {
      materialAny.color.copy(linearColor);
    }
    if (materialAny.emissive) {
      materialAny.emissive.setHex(0x000000);
    }

    materialAny.roughness = 1;
    materialAny.metalness = 0;
    materialAny.envMapIntensity = 0;
    materialAny.reflectivity = 0;
    materialAny.needsUpdate = true;
  }

  /**
   * Sets the shirt view to front or back side. Use this when user explicitly
   * clicks front/back controls or when the view should reflect a specific side.
   */
  protected setShirtViewSide(side: 'front' | 'back'): void {
    if (!this.camera || !this.controls) return;
    this.shirtViewSide.set(side);
    if (side === 'back') {
      this.startCameraTransition(this.backViewAngle);
    } else {
      this.startCameraTransition(this.frontViewAngle);
    }
  }

  private focusFrontView(): void {
    if (!this.camera || !this.controls) return;
    this.shirtViewSide.set('front');
    this.startCameraTransition(this.frontViewAngle);
  }

  private focusBackView(): void {
    if (!this.camera || !this.controls) return;
    this.shirtViewSide.set('back');
    this.startCameraTransition(this.backViewAngle);
  }

  private startCameraTransition(targetAngle: number, duration = 400): void {
    if (!this.camera) return;
    const currentAngle = this.getCurrentCameraAngle();
    const deltaAngle = this.normalizeAngle(targetAngle - currentAngle);
    const { x, y, z } = this.camera.position;
    const radius = THREE.MathUtils.clamp(
      Math.sqrt(x * x + z * z),
      this.cameraMinDistance,
      this.cameraMaxDistance,
    );
    this.controls.target.set(0, 0, 0);
    this.cameraTransition = {
      startAngle: currentAngle,
      deltaAngle,
      duration,
      startTime: performance.now(),
      radius,
      startHeight: y,
    };
  }

  private getCurrentCameraAngle(): number {
    if (!this.camera) return 0;
    const { x, z } = this.camera.position;
    return Math.atan2(x, z);
  }

  private normalizeAngle(angle: number): number {
    let normalized = angle;
    while (normalized > Math.PI) normalized -= Math.PI * 2;
    while (normalized <= -Math.PI) normalized += Math.PI * 2;
    return normalized;
  }

  private updateCameraTransition(timestamp?: number): void {
    if (!this.cameraTransition || timestamp === undefined) return;
    const { startAngle, deltaAngle, duration, startTime, radius, startHeight } =
      this.cameraTransition;
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const currentAngle = startAngle + deltaAngle * progress;

    this.updateCameraPosition(currentAngle, radius, startHeight);

    if (progress >= 1) {
      this.cameraTransition = undefined;
    }
  }

  private updateCameraPosition(
    angle: number,
    radius = this.cameraRadius,
    height = this.cameraHeight,
  ): void {
    if (!this.camera) return;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    this.camera.position.set(x, height, z);
  }

  /**
   * Returns custom angle (in degrees) for a style category if defined in STYLE_TO_CUSTOM_ANGLE mapping.
   * Checks exact match and partial match. Returns null if not found.
<<<<<<< HEAD
   * Special case: pocket only rotates for pants.
=======
   * Special case: pocket only rotates for pants; sleeve only rotates for jackets.
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
   */
  private getCustomAngleForStyle(category: string): number | null {
    if (!category) return null;
    const normalized = category.toLowerCase();

    // Special case: pocket should only rotate for pants
    const isPocketCategory = normalized.includes('pocket');
    const isPant = this.customizationType().toLowerCase().includes('pant');
    if (isPocketCategory && !isPant) {
      return null;
    }

<<<<<<< HEAD
=======
    // Special case: sleeve should only rotate for jackets
    const isSleeveCategory = normalized.includes('sleeve');
    const isJacket = this.customizationType().toLowerCase().includes('jacket');
    if (isSleeveCategory && !isJacket) {
      return null;
    }

>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    // Direct match
    if (Customization.STYLE_TO_CUSTOM_ANGLE[normalized] !== undefined) {
      return Customization.STYLE_TO_CUSTOM_ANGLE[normalized];
    }
    // Partial match: category contains any mapping key
    for (const key of Object.keys(Customization.STYLE_TO_CUSTOM_ANGLE)) {
      if (normalized.includes(key) || key.includes(normalized)) {
        return Customization.STYLE_TO_CUSTOM_ANGLE[key];
      }
    }
    return null;
  }

  /**
   * Returns view position for a style category using STYLE_TO_VIEW_POSITION mapping.
   * Checks exact match and partial match (category contains mapping key). Defaults to 'front'.
   * Special case: cuffs only rotate to back for shirts, not pants.
   */
  private getViewPositionForStyle(category: string): 'front' | 'back' {
    if (!category) return 'front';
    const normalized = category.toLowerCase();

    // Special case: cuffs should not rotate to back for pants
    const isCuffCategory = normalized.includes('cuff');
    const isPant = this.customizationType().toLowerCase().includes('pant');

    if (isCuffCategory && isPant) {
      return 'front';
    }

    // Direct match
    if (Customization.STYLE_TO_VIEW_POSITION[normalized]) {
      return Customization.STYLE_TO_VIEW_POSITION[normalized];
    }
    // Partial match: category contains any mapping key
    for (const key of Object.keys(Customization.STYLE_TO_VIEW_POSITION)) {
      if (normalized.includes(key) || key.includes(normalized)) {
        return Customization.STYLE_TO_VIEW_POSITION[key];
      }
    }
    return 'front';
  }

  private initializeDefaultStyles(stylesMap: { [key: string]: Style[] }): void {
    const defaults: { [key: string]: Style } = {};
    Object.keys(stylesMap).forEach((category) => {
      const list = stylesMap[category];
      if (list && list.length > 0) {
        defaults[category] = list[0];
      }
    });

    if (Object.keys(defaults).length > 0) {
      this.selectedStyles.set(defaults);
    }
  }

  private reapplyStoredStyles(): void {
    this.selectedMeshesByStyle = {};
    const stored = this.selectedStyles();
    Object.keys(stored).forEach((category) => {
      const style = stored[category];
      if (style) {
        this.applyStyle(category, style, false);
      }
    });
  }

  // Apply style flags to control mesh visibility using blend shapes
  private applyStyleFlags(styleFlags: { [key: string]: boolean }, styleCategory?: string): void {
    if (!this.model) return;
    const normalizedStyleCategory = this.normalizeStyleCategory(styleCategory);
    const previousCategoryMeshes = normalizedStyleCategory
      ? [...(this.selectedMeshesByStyle[normalizedStyleCategory] ?? [])]
      : [];

    // debug wrapper: group logs so it's easy to expand/collapse
    if (this.isDev) {
<<<<<<< HEAD
      // console.groupCollapsed('applyStyleFlags', styleCategory, styleFlags);
=======
      console.groupCollapsed('applyStyleFlags', styleCategory, styleFlags);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
      if (previousCategoryMeshes.length) {
        console.log(
          'previous meshes for style category',
          normalizedStyleCategory,
          previousCategoryMeshes,
        );
      }
    }

    // For debugging, capture visible meshes before changes
    let beforeVisible: string[] = [];
    if (this.isDev) {
      this.model.traverse((child: any) => {
        if (child.isMesh && child.name && child.visible) {
          beforeVisible.push(child.name);
        }
      });
<<<<<<< HEAD
      // console.log('before applyStyleFlags visible meshes', beforeVisible);
=======
      console.log('before applyStyleFlags visible meshes', beforeVisible);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    }

    // Collect all mesh names from the model
    const allModelMeshes: string[] = [];
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        allModelMeshes.push(child.name);
      }
    });

    // Find which flags are TRUE in the API response
    const trueFlagKeys = Object.keys(styleFlags).filter((key) => styleFlags[key] === true);
    const falseFlagKeys = Object.keys(styleFlags).filter((key) => styleFlags[key] === false);

    // Match TRUE flags with mesh names (exact match or contains match)
    const meshesToShow: string[] = [];
    trueFlagKeys.forEach((flagKey) => {
      const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');

      allModelMeshes.forEach((meshName) => {
        const normalizedMeshName = meshName.toLowerCase().replace(/_/g, '-');

        // Check for exact match or if mesh name contains the flag
        if (
          normalizedMeshName === normalizedFlag ||
          normalizedMeshName.includes(normalizedFlag) ||
          normalizedFlag.includes(normalizedMeshName)
        ) {
          if (!meshesToShow.includes(meshName)) {
            meshesToShow.push(meshName);
          }
        }
      });
    });
    if (this.isDev) {
<<<<<<< HEAD
      // console.log('meshesToShow from TRUE flags', meshesToShow);
=======
      console.log('meshesToShow from TRUE flags', meshesToShow);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    }

    // Match FALSE flags with mesh names to hide
    const meshesToHide: string[] = [];
    falseFlagKeys.forEach((flagKey) => {
      const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');
<<<<<<< HEAD
      const matchingMeshes: string[] = [];
      allModelMeshes.forEach((meshName) => {
        const normalizedMeshName = meshName.toLowerCase().replace(/_/g, '-');
=======

      allModelMeshes.forEach((meshName) => {
        const normalizedMeshName = meshName.toLowerCase().replace(/_/g, '-');

>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
        if (
          normalizedMeshName === normalizedFlag ||
          normalizedMeshName.includes(normalizedFlag) ||
          normalizedFlag.includes(normalizedMeshName)
        ) {
<<<<<<< HEAD
          matchingMeshes.push(meshName);
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          if (!meshesToHide.includes(meshName)) {
            meshesToHide.push(meshName);
          }
        }
      });
      
      if (this.isDev && matchingMeshes.length > 0) {
        // console.log(`Flag "${flagKey}" (false) matches meshes to hide:`, matchingMeshes);
      }
    });
    if (this.isDev) {
<<<<<<< HEAD
      // console.log('meshesToHide from FALSE flags', meshesToHide);
=======
      console.log('meshesToHide from FALSE flags', meshesToHide);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    }

    // Get meshes that belong to the current style category
    const categoryMeshes: string[] = [];
    if (styleCategory) {
      const normalizedCategory = styleCategory.toLowerCase().replace(/\s+/g, '-');

      allModelMeshes.forEach((meshName) => {
        const normalizedMeshName = meshName.toLowerCase().replace(/_/g, '-');

        // Check if mesh name contains words from the category
        const categoryWords = normalizedCategory.split('-');
        const matchesCategory = categoryWords.some(
          (word) => word.length > 2 && normalizedMeshName.includes(word),
        );

        if (matchesCategory) {
          categoryMeshes.push(meshName);
        }
      });
    }
    if (this.isDev) {
<<<<<<< HEAD
      // console.log('meshes in current style category', categoryMeshes);
      const outsideShow = meshesToShow.filter((m) => !categoryMeshes.includes(m));
      if (outsideShow.length) {
        // console.log('meshesToShow outside category (will still apply)', outsideShow);
      }
      const outsideHide = meshesToHide.filter((m) => !categoryMeshes.includes(m));
      if (outsideHide.length) {
        // console.log('meshesToHide outside category (will still apply)', outsideHide);
=======
      console.log('meshes in current style category', categoryMeshes);
      const outsideShow = meshesToShow.filter((m) => !categoryMeshes.includes(m));
      if (outsideShow.length) {
        console.log('meshesToShow outside category (will still apply)', outsideShow);
      }
      const outsideHide = meshesToHide.filter((m) => !categoryMeshes.includes(m));
      if (outsideHide.length) {
        console.log('meshesToHide outside category (will still apply)', outsideHide);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
      }
    }

    // Apply visibility. explicit show/hide from API always override category filtering.
    // category restriction is only applied when there is no explicit flag for a mesh.
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        const wasVisible = child.visible;
        let newVis = wasVisible;

        if (previousCategoryMeshes.includes(child.name)) {
          newVis = false;
        }

        if (meshesToShow.includes(child.name)) {
          newVis = true;
          if (this.isDev && !categoryMeshes.includes(child.name)) {
<<<<<<< HEAD
            // console.log(`flagged show outside category: ${child.name}`);
=======
            console.log(`flagged show outside category: ${child.name}`);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          }
        } else if (meshesToHide.includes(child.name)) {
          newVis = false;
          if (this.isDev && !categoryMeshes.includes(child.name)) {
<<<<<<< HEAD
            // console.log(`flagged hide outside category: ${child.name}`);
=======
            console.log(`flagged hide outside category: ${child.name}`);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          }
        } else {
          // no explicit flag; still obey category-only rule (hide unmentioned meshes when there
          // are true flags in this category)
          if (
            categoryMeshes.length > 0 &&
            trueFlagKeys.length > 0 &&
            categoryMeshes.includes(child.name)
          ) {
            newVis = false;
          }
        }

        child.visible = newVis;
        if (this.isDev) {
          if (wasVisible !== newVis) {
<<<<<<< HEAD
            // console.log(`mesh visibility changed: ${child.name} ${wasVisible}→${newVis}`);
=======
            console.log(`mesh visibility changed: ${child.name} ${wasVisible}→${newVis}`);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          }
        }
      }

      // Also handle blend shapes if they exist
      if (child.isMesh && child.morphTargetDictionary && child.morphTargetInfluences) {
        const dict = child.morphTargetDictionary;

        Object.keys(styleFlags).forEach((flagKey) => {
          const flagValue = styleFlags[flagKey];

          if (dict[flagKey] !== undefined) {
            const index = dict[flagKey];
            const targetValue = flagValue ? 1 : 0;
            child.morphTargetInfluences[index] = targetValue;

            const blendShape = this.blendShapes.find(
              (b) => b.meshName === child.name && b.shapeName === flagKey,
            );
            if (blendShape) {
              blendShape.value = targetValue;
            }
          }
        });
      }
    });

    if (normalizedStyleCategory) {
      this.selectedMeshesByStyle[normalizedStyleCategory] = meshesToShow.filter(
        (meshName) => !meshesToHide.includes(meshName),
      );
    }

    // Update mesh list
    this.rebuildMeshList();

    // after applying flags, log resulting visibility and differences
    if (this.isDev) {
      let afterVisible: string[] = [];
      this.model.traverse((child: any) => {
        if (child.isMesh && child.name && child.visible) {
          afterVisible.push(child.name);
        }
      });
<<<<<<< HEAD
      // console.log('after applyStyleFlags visible meshes', afterVisible);
      const added = afterVisible.filter((n) => !beforeVisible.includes(n));
      const removed = beforeVisible.filter((n) => !afterVisible.includes(n));
      // console.log('visibility added (now visible)', added);
      // console.log('visibility removed (now hidden)', removed);
=======
      console.log('after applyStyleFlags visible meshes', afterVisible);
      const added = afterVisible.filter((n) => !beforeVisible.includes(n));
      const removed = beforeVisible.filter((n) => !afterVisible.includes(n));
      console.log('visibility added (now visible)', added);
      console.log('visibility removed (now hidden)', removed);
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
      console.groupEnd();
    }
  }

  private normalizeStyleCategory(styleCategory?: string): string {
    return (styleCategory ?? '').trim().toLowerCase();
  }

  private isSleeveCategory(styleKey: string): boolean {
    const normalized = this.normalizeStyleCategory(styleKey);
    return normalized === 'sleeve' || normalized === 'sleeves';
  }

  private isCuffCategory(styleKey: string): boolean {
    const normalized = this.normalizeStyleCategory(styleKey);
    return normalized === 'cuff' || normalized === 'cuffs';
  }

  private isCollarCategory(styleKey: string): boolean {
    const normalized = this.normalizeStyleCategory(styleKey);
    return normalized === 'collar' || normalized === 'collars';
  }

  private enforceCuffButtonVisibility(styleKey: string, style: Style): void {
    if (!this.model || !this.isCuffCategory(styleKey)) {
      return;
    }

    const styleName = (style?.name ?? '').toLowerCase();
    const isOneButton = /(\b1\b|one)\s*button/.test(styleName);
    const isTwoButton = /(\b2\b|two)\s*button/.test(styleName);

    if (!isOneButton && !isTwoButton) {
      return;
    }

    this.model.traverse((child: any) => {
      if (!child.isMesh || !child.name) {
        return;
      }

      const meshName = child.name.toLowerCase().replace(/_/g, '-');
      if (isOneButton && meshName.includes('cuffs-2-button')) {
        child.visible = false;
      }
      if (isTwoButton && meshName.includes('cuffs-1-button')) {
        child.visible = false;
      }
    });
  }

  private enforceSleeveVariantVisibility(styleKey: string, style: Style): void {
    if (!this.model || !this.isSleeveCategory(styleKey)) {
      return;
    }

    const styleName = (style?.name ?? '').toLowerCase();
    const isShort = /short|half/.test(styleName);
    const isLong = /long/.test(styleName);

    if (!isShort && !isLong) {
      return;
    }

    this.model.traverse((child: any) => {
      if (!child.isMesh || !child.name) {
        return;
      }

      const meshName = child.name.toLowerCase().replace(/_/g, '-');

      if (isShort) {
        // Hide long/full sleeve variants
        if (
          meshName.includes('sleeve') &&
          (meshName.includes('long') || meshName.includes('full'))
        ) {
          child.visible = false;
        }
        // Hide ALL cuff-related meshes for short/half sleeves
        if (meshName.includes('cuff')) {
          child.visible = false;
        }
      }

      if (isLong) {
        // Hide short/half sleeve variants
        if (
          meshName.includes('sleeve') &&
          (meshName.includes('short') || meshName.includes('half'))
        ) {
          child.visible = false;
        }
      }
    });

    // For short sleeves, also remove any loaded cuff style meshes
    if (isShort) {
      Object.keys(this.styleMeshes)
        .filter((slotKey) => this.normalizeStyleCategory(slotKey).includes('cuff'))
        .forEach((slotKey) => this.removeStyleMeshBySlot(slotKey));

      this.cuffVisible.set(false);
    }

    if (isLong) {
      this.cuffVisible.set(true);
    }
  }

  private enforceCollarVariantVisibility(styleKey: string, style: Style): void {
    if (!this.model || !this.isCollarCategory(styleKey)) {
      return;
    }

    const normalizedCategory = this.normalizeStyleCategory(styleKey);
    const currentStyleId = style?.id;

    // Get all collar-related meshes from the model
    const allCollarMeshes: string[] = [];
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        const meshName = child.name.toLowerCase().replace(/_/g, '-');
        if (meshName.includes('collar')) {
          allCollarMeshes.push(child.name);
        }
      }
    });

    // Hide all collar meshes first
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name && allCollarMeshes.includes(child.name)) {
        child.visible = false;
      }
    });

    // Then show only COLLAR meshes that match the current style's flags
    if (style.style_flags) {
      const trueFlagKeys = Object.keys(style.style_flags).filter(
        (key) => style.style_flags![key] === true,
      );

      trueFlagKeys.forEach((flagKey) => {
        const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');

        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            const meshName = child.name.toLowerCase().replace(/_/g, '-');

            // Show meshes that match this flag AND are collar meshes only
            if (
              allCollarMeshes.includes(child.name) &&
              (meshName.includes(normalizedFlag) || normalizedFlag.includes(meshName))
            ) {
              child.visible = true;
            }
          }
        });
      });
    }
  }

  private removeStyleMeshBySlot(slotKey: string): void {
    const mesh = this.styleMeshes[slotKey];
    if (!mesh) return;

    this.model.remove(mesh);
    mesh.traverse((child: any) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((mat: any) => mat.dispose());
        } else {
          child.material.dispose();
        }
      }
    });

    delete this.styleMeshes[slotKey];
    delete this.styleMeshCategoryBySlot[slotKey];
  }

  private removeStyleMeshesByCategory(styleCategory: string, exceptSlotKey?: string): void {
    const normalizedCategory = this.normalizeStyleCategory(styleCategory);
    if (!normalizedCategory) {
      return;
    }

    Object.keys(this.styleMeshCategoryBySlot)
      .filter((slotKey) => {
        if (exceptSlotKey && slotKey === exceptSlotKey) {
          return false;
        }
        return this.styleMeshCategoryBySlot[slotKey] === normalizedCategory;
      })
      .forEach((slotKey) => this.removeStyleMeshBySlot(slotKey));
  }

  /**
<<<<<<< HEAD
   * Merges TRUE flags from OTHER categories (not the one just changed).
   * Called after each style change to preserve visual effects from multiple style categories.
   * For example: back style box-pleat flag stays visible even after selecting pocket style.
   * excludeCategory: the category that was just changed (already handled by applyStyleFlags)
   */
  private applyAccumulatedStyleFlags(excludeCategory?: string, excludeMeshes: string[] = []): void {
=======
   * Merges TRUE flags from all currently selected styles and shows all matching meshes.
   * Called after each style change to preserve visual effects from multiple style categories.
   * For example: back style box-pleat flag stays visible even after selecting bottom style round.
   */
  private applyAccumulatedStyleFlags(): void {
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    if (!this.model) return;

    const selected = this.selectedStyles();
    const mergedTrueFlags: { [key: string]: boolean } = {};

<<<<<<< HEAD
    // Collect TRUE flags from all selected styles.  We will still apply shows from every
    // category, but later we will explicitly prevent the listed `excludeMeshes` from being
    // re-shown.
=======
    // Collect all TRUE flags from all selected styles
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    Object.keys(selected).forEach((styleKey) => {
      const style = selected[styleKey];
      if (style?.style_flags) {
        const styleFlags = style.style_flags;
        Object.keys(styleFlags).forEach((flagKey) => {
          if (styleFlags[flagKey] === true) {
            mergedTrueFlags[flagKey] = true;
          }
        });
      }
    });

<<<<<<< HEAD
    if (this.isDev && excludeCategory) {
      // console.log(`applyAccumulatedStyleFlags: excluding meshes from previous option in "${excludeCategory}":`, excludeMeshes);
    }

    if (Object.keys(mergedTrueFlags).length === 0) {
      if (this.isDev) {
        // console.log('applyAccumulatedStyleFlags: no TRUE flags from other categories');
      }
      return;
    }

    if (this.isDev) {
      // console.log(
      //   'applyAccumulatedStyleFlags: merged TRUE flags from OTHER categories',
      //   mergedTrueFlags,
      // );
=======
    if (Object.keys(mergedTrueFlags).length === 0) return;

    if (this.isDev) {
      console.log(
        'applyAccumulatedStyleFlags: merged TRUE flags from all selected styles',
        mergedTrueFlags,
      );
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    }

    // Collect all mesh names from the model
    const allModelMeshes: string[] = [];
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        allModelMeshes.push(child.name);
      }
    });

<<<<<<< HEAD

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    // Match merged TRUE flags with mesh names
    const meshesToShow: string[] = [];
    Object.keys(mergedTrueFlags).forEach((flagKey) => {
      const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');
<<<<<<< HEAD
      const matchingMeshes: string[] = [];
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
      allModelMeshes.forEach((meshName) => {
        const normalizedMeshName = meshName.toLowerCase().replace(/_/g, '-');
        if (
          normalizedMeshName === normalizedFlag ||
          normalizedMeshName.includes(normalizedFlag) ||
          normalizedFlag.includes(normalizedMeshName)
        ) {
<<<<<<< HEAD
          matchingMeshes.push(meshName);
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          if (!meshesToShow.includes(meshName)) {
            meshesToShow.push(meshName);
          }
        }
      });
<<<<<<< HEAD
      if (this.isDev && matchingMeshes.length > 0) {
        // console.log(`Flag "${flagKey}" matches meshes to SHOW:`, matchingMeshes);
      }
    });

    if (this.isDev) {
      // console.log('applyAccumulatedStyleFlags: meshesToShow', meshesToShow);
    }

    // Apply accumulated visibility: TRUE flags take priority over FALSE flags
    // Additionally, ensure any meshes explicitly excluded (from previous option) are never
    // re-shown by this process.
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        if (excludeMeshes.includes(child.name)) {
          // keep hidden if they were hidden earlier
          if (this.isDev && child.visible) {
            // console.log(`NOT showing ${child.name} (excluded previous mesh)`);
          }
          return;
        }

        if (meshesToShow.includes(child.name)) {
          child.visible = true;
          if (this.isDev) {
            // console.log(`Showing mesh: ${child.name} (accumulated TRUE flag)`);
          }
        }
        // previously we hid meshes based on merged FALSE flags, but that could remove other
        // categories when switching.  All hides should occur in applyStyleFlags already.
        
=======
    });

    if (this.isDev) {
      console.log('applyAccumulatedStyleFlags: accumulated meshesToShow', meshesToShow);
    }

    // Apply accumulated visibility: show any mesh that matches TRUE flags from any selected style
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name && meshesToShow.includes(child.name)) {
        child.visible = true;
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
      }
    });

    // Re-enforce sleeve/cuff/collar constraints after accumulated flags
    Object.keys(selected).forEach((styleKey) => {
      const style = selected[styleKey];
      if (style && this.isSleeveCategory(styleKey)) {
        this.enforceSleeveVariantVisibility(styleKey, style);
      }
      if (style && this.isCuffCategory(styleKey)) {
        this.enforceCuffButtonVisibility(styleKey, style);
      }
      if (style && this.isCollarCategory(styleKey)) {
        this.enforceCollarVariantVisibility(styleKey, style);
      }
    });
  }

  // Apply allowed flags from fabric selection
  private applyAllowedFlags(allowedFlags: { [key: string]: boolean }): void {
    if (!this.model) return;

    this.model.traverse((child: any) => {
      if (child.isMesh && child.morphTargetDictionary && child.morphTargetInfluences) {
        const dict = child.morphTargetDictionary;

        // Iterate through all allowed flags
        Object.keys(allowedFlags).forEach((flagKey) => {
          const flagValue = allowedFlags[flagKey];

          // Check if this mesh has a blend shape matching the flag key
          if (dict[flagKey] !== undefined) {
            const index = dict[flagKey];
            const targetValue = flagValue ? 1 : 0;
            child.morphTargetInfluences[index] = targetValue;

            // Update blend shapes array for UI
            const blendShape = this.blendShapes.find(
              (b) => b.meshName === child.name && b.shapeName === flagKey,
            );
            if (blendShape) {
              blendShape.value = targetValue;
            }
          }
        });
      }
    });
  }

  // Update UV tiling for the selected fabric
  protected updateTiling(axis: 'x' | 'y', value: number): void {
    // Link X and Y values - changing one updates both
    this.uvTilingX.set(value);
    this.uvTilingY.set(value);

    // Reapply the selected fabric with new tiling
    const fabric = this.selectedFabric();
    if (fabric && fabric.pattern_image) {
      this.applyFabricTexture();
    }
  }

  // Apply texture with current tiling values (only mt keys allowed by fabric.allowed_flags)
  private applyFabricTexture(): void {
    const fabric = this.selectedFabric();
    if (!this.model || !fabric || !fabric.pattern_image) return;

    this.isFabricLoading.set(true);
    const textureLoader = new THREE.TextureLoader();
    const textureUrl = fabric.pattern_image;

    let loadingCount = 0;
    let loadedCount = 0;

    // Count meshes that need texture loading (only mt keys where allowed_flags allows)
    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        loadingCount++;
      }
    });

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        textureLoader.load(
          textureUrl,
          (texture) => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(this.uvTilingX(), this.uvTilingY());
            (texture as any).encoding = THREE.sRGBEncoding;

            if (child.material.map) {
              child.material.map.dispose();
            }
            child.material.map = texture;
            child.material.color = new THREE.Color(0xffffff);
            child.material.needsUpdate = true;

            // Track loading completion
            loadedCount++;
            if (loadedCount === loadingCount) {
              this.isFabricLoading.set(false);
            }
          },
          undefined,
          (error) => {
            console.error('Error loading texture:', error);
            loadedCount++;
            if (loadedCount === loadingCount) {
              this.isFabricLoading.set(false);
            }
          },
        );
      }
    });
  }

  // Toggle contrast panel
  protected toggleOption(option: string | null): void {
    this.openedOption.set(option);   // open panel
  }

  // Initialize contrast state
  private initializeContrastState(): void {
    const contrasts = this.contrastOptions();
    const state: { [key: string]: { fabric: Fabric | null; checked: boolean } } = {};

    contrasts.forEach(contrast => {
      state[contrast.key] = { fabric: null, checked: false };
    });

    this.selectedContrasts.set(state);
  }

  // Toggle contrast checkbox
  protected toggleContrastCheckbox(contrastKey: string): void {
    const current = this.selectedContrasts();
    const updated = {
      ...current,
      [contrastKey]: {
        ...current[contrastKey],
        checked: !current[contrastKey]?.checked
      }
    };
    this.selectedContrasts.set(updated);

<<<<<<< HEAD
    if (this.isDev) {
      console.log(
        `❌ Contrast checkbox toggled for "${contrastKey}":`,
        updated[contrastKey].checked ? 'CHECKED ✓' : 'UNCHECKED ✗'
      );
    }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    // Apply or remove contrast based on checkbox state
    if (!updated[contrastKey].checked) {
      // If unchecked, remove contrast by applying main fabric to that mesh
      this.removeContrastFromMesh(contrastKey);
    } else if (updated[contrastKey].fabric) {
      // If checked and has fabric, apply it
      this.applyContrastToMesh(contrastKey, updated[contrastKey].fabric!);
    }
  }

  // Select contrast fabric
  protected selectContrastFabric(contrastKey: string, fabric: Fabric): void {
    const current = this.selectedContrasts();
    const updated = {
      ...current,
      [contrastKey]: {
        fabric: fabric,
        checked: current[contrastKey]?.checked ?? false
      }
    };
    this.selectedContrasts.set(updated);

<<<<<<< HEAD
    if (this.isDev) {
      const fabricType = fabric.pattern_image ? 'PATTERN' : 'SOLID COLOR';
      const fabricName = fabric.name || fabric.color_code || 'Unknown';
      console.log(
        `🎨 Contrast fabric selected for "${contrastKey}":\n`,
        `  Type: ${fabricType}\n`,
        `  Fabric: ${fabricName}\n`,
        `  Will apply: ${updated[contrastKey].checked ? 'YES (checkbox is checked)' : 'NO (waiting for checkbox)'}`,
        fabric
      );
    }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    // Apply contrast if checkbox is checked
    if (updated[contrastKey].checked) {
      this.applyContrastToMesh(contrastKey, fabric);
    }
  }

  // Apply contrast to specific mesh
  private applyContrastToMesh(contrastKey: string, fabric: Fabric): void {
    if (!this.model) return;

    const textureLoader = new THREE.TextureLoader();
    const meshKey = contrastKey;
<<<<<<< HEAD
    let appliedCount = 0;

    if (this.isDev) {
      console.groupCollapsed(`🖌️ Applying contrast to "${contrastKey}" mesh`);
      const fabricType = fabric.pattern_image ? 'PATTERN' : 'SOLID COLOR';
      console.log(`Fabric Type: ${fabricType}`);
      console.log(`Fabric Name: ${fabric.name}`);
      console.log(`Looking for meshes containing: "${meshKey}"`);
    }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material) {
        const meshName = (child.name || '').toLowerCase().replace(/_/g, '-');
        const normalizedKey = meshKey.toLowerCase().replace(/_/g, '-');

        if (meshName.includes(normalizedKey) || normalizedKey.includes(meshName)) {
<<<<<<< HEAD
          appliedCount++;
          if (this.isDev) {
            console.log(`✓ Found matching mesh: ${child.name}`);
          }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          if (fabric.pattern_image) {
            textureLoader.load(fabric.pattern_image, (texture) => {
              texture.wrapS = THREE.RepeatWrapping;
              texture.wrapT = THREE.RepeatWrapping;
              texture.repeat.set(this.uvTilingX(), this.uvTilingY());
              (texture as any).encoding = THREE.sRGBEncoding;

              if (child.material.map) {
                child.material.map.dispose();
              }
              child.material.map = texture;
              child.material.color = new THREE.Color(0xffffff);
              child.material.transparent = true;
              child.material.opacity = 1.0;
              child.material.needsUpdate = true;
<<<<<<< HEAD

              if (this.isDev) {
                console.log(
                  `  → Applied PATTERN: ${fabric.name} to ${child.name}\n`,
                  `  → Tiling: ${this.uvTilingX()}x${this.uvTilingY()}\n`,
                  `  → Pattern URL: ${fabric.pattern_image}`
                );
              }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
            });
          } else if (fabric.color_code) {
            const materials: THREE.Material[] = (
              Array.isArray(child.material) ? child.material : [child.material]
            ) as THREE.Material[];

            materials.forEach((material: THREE.Material) => {
              if (!material) return;
              const materialAny = material as any;
              if (materialAny.map) {
                materialAny.map.dispose();
                materialAny.map = null;
              }
              this.applySolidFabricColor(materialAny, fabric.color_code as string, child.name || 'contrast');
<<<<<<< HEAD

              if (this.isDev) {
                console.log(`  → Applied COLOR: ${fabric.name} (${fabric.color_code}) to ${child.name}`);
              }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
            });
          }
        }
      }
    });

<<<<<<< HEAD
    if (this.isDev) {
      console.log(`\n📊 Total meshes updated: ${appliedCount}`);
      console.groupEnd();
    }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    // Also apply to style meshes
    Object.values(this.styleMeshes).forEach((styleMesh) => {
      this.applyContrastToStyleMesh(styleMesh, contrastKey, fabric);
    });
  }

  // Apply contrast to style mesh
  private applyContrastToStyleMesh(mesh: THREE.Group, contrastKey: string, fabric: Fabric): void {
    const textureLoader = new THREE.TextureLoader();
    const meshKey = contrastKey;
<<<<<<< HEAD
    let styleAppliedCount = 0;
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669

    mesh.traverse((child: any) => {
      if (child.isMesh && child.material) {
        const meshName = (child.name || '').toLowerCase().replace(/_/g, '-');
        const normalizedKey = meshKey.toLowerCase().replace(/_/g, '-');

        if (meshName.includes(normalizedKey) || normalizedKey.includes(meshName)) {
<<<<<<< HEAD
          styleAppliedCount++;
          if (this.isDev) {
            console.log(`✓ Found matching STYLE mesh: ${child.name}`);
          }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
          if (fabric.pattern_image) {
            textureLoader.load(fabric.pattern_image, (texture) => {
              texture.wrapS = THREE.RepeatWrapping;
              texture.wrapT = THREE.RepeatWrapping;
              texture.repeat.set(this.uvTilingX(), this.uvTilingY());
              (texture as any).encoding = THREE.sRGBEncoding;

              if (child.material.map) {
                child.material.map.dispose();
              }
              child.material.map = texture;
              child.material.color = new THREE.Color(0xffffff);
              child.material.transparent = true;
              child.material.opacity = 1.0;
              child.material.needsUpdate = true;
<<<<<<< HEAD

              if (this.isDev) {
                console.log(`  → Applied PATTERN to style mesh: ${child.name}`);
              }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
            });
          } else if (fabric.color_code) {
            const materials: THREE.Material[] = (
              Array.isArray(child.material) ? child.material : [child.material]
            ) as THREE.Material[];

            materials.forEach((material: THREE.Material) => {
              if (!material) return;
              const materialAny = material as any;
              if (materialAny.map) {
                materialAny.map.dispose();
                materialAny.map = null;
              }
              this.applySolidFabricColor(materialAny, fabric.color_code as string, child.name || 'contrast');
<<<<<<< HEAD

              if (this.isDev) {
                console.log(`  → Applied COLOR to style mesh: ${child.name}`);
              }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
            });
          }
        }
      }
    });
<<<<<<< HEAD

    if (this.isDev && styleAppliedCount > 0) {
      console.log(`📊 Style meshes updated: ${styleAppliedCount}`);
    }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
  }

  // Remove contrast from mesh (reapply main fabric)
  private removeContrastFromMesh(contrastKey: string): void {
    const mainFabric = this.selectedFabric();
    if (!mainFabric) return;

<<<<<<< HEAD
    if (this.isDev) {
      console.groupCollapsed(`🗑️ Removing contrast from "${contrastKey}" mesh`);
      console.log(`Reapplying main fabric: ${mainFabric.name}`);
    }

    const meshKey = contrastKey;

    if (this.model) {
      let removedCount = 0;
=======
    const meshKey = contrastKey;

    if (this.model) {
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
      this.model.traverse((child: any) => {
        if (child.isMesh && child.material) {
          const meshName = (child.name || '').toLowerCase().replace(/_/g, '-');
          const normalizedKey = meshKey.toLowerCase().replace(/_/g, '-');

          if (meshName.includes(normalizedKey) || normalizedKey.includes(meshName)) {
<<<<<<< HEAD
            removedCount++;
            if (this.isDev) {
              console.log(`✓ Resetting mesh: ${child.name}`);
            }

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
            // Reapply main fabric
            if (mainFabric.pattern_image) {
              const textureLoader = new THREE.TextureLoader();
              textureLoader.load(mainFabric.pattern_image, (texture) => {
                texture.wrapS = THREE.RepeatWrapping;
                texture.wrapT = THREE.RepeatWrapping;
                texture.repeat.set(this.uvTilingX(), this.uvTilingY());
                (texture as any).encoding = THREE.sRGBEncoding;

                if (child.material.map) {
                  child.material.map.dispose();
                }
                child.material.map = texture;
                child.material.color = new THREE.Color(0xffffff);
                child.material.transparent = true;
                child.material.opacity = 1.0;
                child.material.needsUpdate = true;
<<<<<<< HEAD

                if (this.isDev) {
                  console.log(`  → Reapplied main PATTERN: ${mainFabric.name} to ${child.name}`);
                }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
              });
            } else if (mainFabric.color_code) {
              const materials: THREE.Material[] = (
                Array.isArray(child.material) ? child.material : [child.material]
              ) as THREE.Material[];

              materials.forEach((material: THREE.Material) => {
                if (!material) return;
                const materialAny = material as any;
                if (materialAny.map) {
                  materialAny.map.dispose();
                  materialAny.map = null;
                }
                this.applySolidFabricColor(materialAny, mainFabric.color_code as string, child.name || 'main');
<<<<<<< HEAD

                if (this.isDev) {
                  console.log(
                    `  → Reapplied main COLOR: ${mainFabric.name} (${mainFabric.color_code}) to ${child.name}`
                  );
                }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
              });
            }
          }
        }
      });
<<<<<<< HEAD
      if (this.isDev) {
        console.log(`\n📊 Total meshes reset: ${removedCount}`);
        console.groupEnd();
      }
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
    }

    // Also reapply to style meshes
    Object.values(this.styleMeshes).forEach((styleMesh) => {
      if (mainFabric) {
        this.reapplyMainFabricToStyleMesh(styleMesh, contrastKey, mainFabric);
      }
    });
  }

  // Reapply main fabric to style mesh
  private reapplyMainFabricToStyleMesh(mesh: THREE.Group, contrastKey: string, fabric: Fabric): void {
    const textureLoader = new THREE.TextureLoader();
    const meshKey = contrastKey;

    mesh.traverse((child: any) => {
      if (child.isMesh && child.material) {
        const meshName = (child.name || '').toLowerCase().replace(/_/g, '-');
        const normalizedKey = meshKey.toLowerCase().replace(/_/g, '-');

        if (meshName.includes(normalizedKey) || normalizedKey.includes(meshName)) {
          if (fabric.pattern_image) {
            textureLoader.load(fabric.pattern_image, (texture) => {
              texture.wrapS = THREE.RepeatWrapping;
              texture.wrapT = THREE.RepeatWrapping;
              texture.repeat.set(this.uvTilingX(), this.uvTilingY());
              (texture as any).encoding = THREE.sRGBEncoding;

              if (child.material.map) {
                child.material.map.dispose();
              }
              child.material.map = texture;
              child.material.color = new THREE.Color(0xffffff);
              child.material.transparent = true;
              child.material.opacity = 1.0;
              child.material.needsUpdate = true;
            });
          } else if (fabric.color_code) {
            const materials: THREE.Material[] = (
              Array.isArray(child.material) ? child.material : [child.material]
            ) as THREE.Material[];

            materials.forEach((material: THREE.Material) => {
              if (!material) return;
              const materialAny = material as any;
              if (materialAny.map) {
                materialAny.map.dispose();
                materialAny.map = null;
              }
              this.applySolidFabricColor(materialAny, fabric.color_code as string, child.name || 'main');
            });
          }
        }
      }
    });
  }

  // Select button
  protected selectButton(button: any): void {
    this.selectedButton.set(button);
    // Apply button to model if button_flags exist
    if (button.button_flags) {
      this.applyButtonOrThread(button.button_flags, button.image);
    }
  }

  // Select thread
  protected selectThread(thread: any): void {
    this.selectedThread.set(thread);
    // Apply thread to model if thread_flags exist
    if (thread.thread_flags) {
      this.applyButtonOrThread(thread.thread_flags, thread.image);
    }
  }

  // Apply button or thread using flags
  private applyButtonOrThread(flags: { [key: string]: boolean }, imageUrl: string): void {
    if (!this.model) return;

    const textureLoader = new THREE.TextureLoader();
    const flagKeys = Object.keys(flags).filter(key => flags[key] === true);

    flagKeys.forEach(flagKey => {
      this.model.traverse((child: any) => {
        if (child.isMesh && child.material) {
          const meshName = (child.name || '').toLowerCase().replace(/_/g, '-');
          const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');

          if (meshName.includes(normalizedFlag) || normalizedFlag.includes(meshName)) {
            // Apply image texture
            textureLoader.load(imageUrl, (texture) => {
              (texture as any).encoding = THREE.sRGBEncoding;

              if (child.material.map) {
                child.material.map.dispose();
              }
              child.material.map = texture;
              child.material.needsUpdate = true;
            });
          }
        }
      });
    });
  }

  onContrastToggle(event: any, option: string) {
    if (event.target.checked) {
      this.openedOption.set(option);   // open panel
    } else {
      this.openedOption.set(null);     // close panel
    }
  }
<<<<<<< HEAD

=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
}
