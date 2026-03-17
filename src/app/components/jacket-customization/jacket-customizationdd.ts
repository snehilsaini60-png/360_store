import { Component, AfterViewInit, OnDestroy, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule, KeyValuePipe, Location } from '@angular/common';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { environment } from '../../../environments/environment';
import { GarmentService } from '../../services/garment.service';
import { ShowroomStateService } from '../../services/showroom-state.service';
import { GarmentData, Fabric, Style } from '../../models/garment.model';

@Component({
  selector: 'app-jacket-customization',
  templateUrl: './jacket-customization.html',
  styleUrls: ['./jacket-customization.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeyValuePipe, CommonModule],
})
export class JacketCustomization implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly garmentService = inject(GarmentService);
  private readonly showroomState = inject(ShowroomStateService);

  protected customizationType = signal<string>('jacket');
  protected garmentData = signal<GarmentData | null>(null);
  protected solidFabrics = signal<Fabric[]>([]);
  protected patternFabrics = signal<Fabric[]>([]);
  protected styles = signal<{ [key: string]: Style[] }>({});
  protected selectedFabric = signal<Fabric | null>(null);
  protected uvTilingX = signal<number>(10);
  protected uvTilingY = signal<number>(10);
  protected showTilingControls = signal<boolean>(false);
  protected activeTab = signal<'fabric' | 'style' | 'measurements'>('fabric');
  protected selectedStyles = signal<{ [key: string]: Style }>({});
  protected meshPickerActive = signal<boolean>(false);
  protected cuffVisible = signal<boolean>(true);
  protected sleeveIsShort = signal<boolean>(false);
  protected activeCategory = signal<string | null>(null);
  protected selectedSubFabricId = signal<number | null>(null);
  protected fabricMenuOpen = signal<boolean>(true);
  protected styleMenuOpen = signal<boolean>(false);
  protected shirtViewSide = signal<'front' | 'back'>('front');
  protected meshListVisible = signal<boolean>(false);
  protected sidebarOpen = signal<boolean>(false);
  protected openedOption = signal<string | null>(null);

  /** Dev-only: show mesh visibility checkboxes (enabled when not in production) */
  protected isDev = !environment.production;

  private styleMeshes: { [slotKey: string]: THREE.Group } = {};
  private styleMeshCategoryBySlot: { [slotKey: string]: string } = {};
  private selectedMeshesByStyle: { [styleCategory: string]: string[] } = {};
  /** Meshes explicitly hidden because their style option was replaced; never re-shown by accumulated flags. */
  private explicitlyHiddenMeshes = new Set<string>();
  /**
   * Per-category pool: only meshes this category controls.
   * Derived from flags that vary across options within the same category.
   * Cross-garment flags (same in every option) are excluded, preventing
   * cross-category contamination.
   */
  private categoryMeshPools: Map<string, string[]> = new Map();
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
  private _resizeHandler?: () => void;
  private readonly cameraRadius = 1.5;
  private readonly cameraHeight = 0.2;
  private readonly cameraMinDistance = 0.8;
  private readonly cameraMaxDistance = 2.5;
  private readonly cameraMinPolarAngle = Math.PI / 8;
  private readonly cameraMaxPolarAngle = Math.PI / 2;
  private readonly frontViewAngle = 0;
  private readonly backViewAngle = Math.PI;

  /** Maps style category to view position. */
  private static readonly STYLE_TO_VIEW_POSITION: Record<string, 'front' | 'back'> = {
    vent: 'back',
    back: 'back',
  };

  /** Maps style category to custom angle in degrees. Sleeve rotates at 145° for jackets. */
  private static readonly STYLE_TO_CUSTOM_ANGLE: Record<string, number> = {
    sleeve: 145,
  };

  private cameraTransition?: {
    startAngle: number;
    deltaAngle: number;
    duration: number;
    startTime: number;
    radius: number;
    startHeight: number;
  };

  meshesInfo: any[] = [];
  blendShapes: { meshName: string; shapeName: string; index: number; value: number }[] = [];
  protected isLoading = signal<boolean>(true);
  protected isFabricLoading = signal<boolean>(false);

  ngOnInit(): void {
    console.log('JacketCustomization isDev:', this.isDev);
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

  switchTab(tab: 'fabric' | 'style' | 'measurements'): void {
    this.activeTab.set(tab);
    this.activeCategory.set(null);
    this.selectedSubFabricId.set(null);
  }

  protected setDefaultCategory(category: string = 'solid'): void {
    this.activeCategory.set(category);
  }

  protected isCategoryMatch(category: string, shouldMatch = true): boolean {
    const isMatch = this.activeCategory() === category;
    return shouldMatch ? isMatch : !isMatch;
  }

  protected openCategory(category: string): void {
    this.activeCategory.set(category);

    if (category === 'fabric' || category === 'solid' || category === 'pattern') {
      this.activeTab.set('fabric');
      this.fabricMenuOpen.set(true);
      this.styleMenuOpen.set(false);
    } else {
      // style category
      this.activeTab.set('style');
      this.styleMenuOpen.set(true);
      this.fabricMenuOpen.set(false);

      const customAngle = this.getCustomAngleForStyle(category);
      if (customAngle !== null) {
        const angleInRadians = (customAngle * Math.PI) / 180;
        this.startCameraTransition(angleInRadians);
      } else {
        this.setShirtViewSide(this.getViewPositionForStyle(category));
      }
    }
  }

  protected toggleFabricMenu(): void {
    this.fabricMenuOpen.set(!this.fabricMenuOpen());
    if (this.fabricMenuOpen()) {
      this.styleMenuOpen.set(false);
      this.activeTab.set('fabric');
    }
    this.setShirtViewSide('front');
  }

  protected toggleStyleMenu(): void {
    this.styleMenuOpen.set(!this.styleMenuOpen());
    if (this.styleMenuOpen()) {
      this.fabricMenuOpen.set(false);
      this.activeTab.set('style');
      const category = this.activeCategory();
      this.setShirtViewSide(category ? this.getViewPositionForStyle(category) : 'front');
    }
  }

  protected selectFabricSub(fabric: Fabric): void {
    if (!fabric) return;
    this.selectedSubFabricId.set((fabric.id as any) || null);
    this.selectedFabric.set(fabric);
    this.activeTab.set('fabric');
  }

  toggleMeshPicker(): void {
    this.meshPickerActive.set(!this.meshPickerActive());
  }

  ngAfterViewInit(): void {
    sessionStorage.setItem('fromCustomization', 'true');

    const handlePopState = () => {
      if (sessionStorage.getItem('fromCustomization') === 'true') {
        sessionStorage.removeItem('fromCustomization');
        this.showroomState.setPendingHotspot('Hotspot02');
        this.router.navigate(['/']);
      }
    };

    window.addEventListener('popstate', handlePopState);
    (this as any)._popstateHandler = handlePopState;

    this.route.params.subscribe((params) => {
      const type = params['type'] || 'jacket';
      this.customizationType.set(type);
      this.loadGarmentData(type);
    });

    setTimeout(() => {
      this.initThreeJS();
    }, 100);
  }

  private loadGarmentData(type: string): void {
    this.isLoading.set(true);
    this.garmentService.getGarmentByType(type).subscribe({
      next: (response) => {
        if (response.data && response.data.length > 0) {
          const data = response.data[0];
          this.garmentData.set(data);
          this.solidFabrics.set(data.fabrics.solids || []);
          this.patternFabrics.set(data.fabrics.patterns || []);
          this.styles.set(data.styles || {});
          this.initializeDefaultStyles(data.styles || {});

          this.selectedFabric.set(null);
          this.setDefaultCategory('solid');
          this.activeTab.set('fabric');

          const meshPath = data.garment_type.mesh_path;
          this.loadModel(meshPath);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.loadModel(`${this.imgBase}images/model-view.glb`);
      },
    });
  }

  private buildCompleteMeshUrl(style: Style): string {
    let meshUrl = style.mesh_url;

    if (
      !meshUrl ||
      meshUrl === '/storage' ||
      meshUrl === '/storage/' ||
      !meshUrl.includes('.glb')
    ) {
      const styleKey = style.key || style.name?.toLowerCase().replace(/\s+/g, '-');
      meshUrl = `https://store360.24livehost.com/storage/meshes/${styleKey}-${style.id}.glb`;
    }

    return meshUrl;
  }

  ngOnDestroy(): void {
    sessionStorage.removeItem('fromCustomization');

    if ((this as any)._popstateHandler) {
      window.removeEventListener('popstate', (this as any)._popstateHandler);
    }

    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = undefined;
    }

    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = 0;
    }

    if (this.controls) {
      this.controls.dispose();
    }

    if (this.renderer) {
      try { this.renderer.forceContextLoss(); } catch { /* ignore */ }
      this.renderer.dispose();
      const canvas = this.renderer.domElement;
      if (canvas && canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
      (this as any).renderer = null;
    }
  }

  private initThreeJS(): void {
    const container = document.getElementById('model-container');
    if (!container) return;

    // Remove any stale canvas left from a previous renderer instance.
    Array.from(container.querySelectorAll('canvas')).forEach((c) => c.parentNode?.removeChild(c));

    this.scene = new THREE.Scene();
    this.scene.background = null;

    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(`${this.imgBase}images/studio_small_09.jpg`, (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      (texture as any).encoding = THREE.sRGBEncoding;
      this.scene.environment = texture;
      (this.scene as any).environmentIntensity = 0.4;
    });

    const aspect = container.clientWidth > 0 && container.clientHeight > 0
      ? container.clientWidth / container.clientHeight
      : 1;
    this.camera = new THREE.PerspectiveCamera(100, aspect, 0.1, 1000);
    this.camera.position.set(0, 0.3, 1.5);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch (err) {
      console.error('WebGLRenderer creation failed:', err);
      this.isLoading.set(false);
      return;
    }

    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    (this.renderer as any).outputEncoding = THREE.sRGBEncoding;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = this.cameraMinDistance;
    this.controls.maxDistance = this.cameraMaxDistance;
    this.controls.minPolarAngle = this.cameraMinPolarAngle;
    this.controls.maxPolarAngle = this.cameraMaxPolarAngle;
    this.controls.enablePan = false;

    this.renderer.domElement.addEventListener('click', (event) => this.onCanvasClick(event));

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.8);
    keyLight.position.set(5, 5, 5);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.4);
    fillLight.position.set(-5, 3, 2);
    this.scene.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xffffff, 0.25);
    backLight.position.set(0, 3, -5);
    this.scene.add(backLight);

    this._resizeHandler = () => this.onWindowResize();
    window.addEventListener('resize', this._resizeHandler);
  }

  private loadModel(modelPath: string): void {
    const loader = new GLTFLoader();

    loader.load(
      modelPath,
      (gltf) => {
        if (this.model) {
          this.scene.remove(this.model);
        }

        this.model = gltf.scene;

        const box = new THREE.Box3().setFromObject(this.model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = maxDim > 0 ? 2.5 / maxDim : 1;
        this.model.scale.set(scale, scale, scale);

        this.model.traverse((child: any) => {
          if (child.isMesh) {
            child.frustumCulled = true;
            if (child.material) {
              child.material.needsUpdate = true;
              child.material.side = THREE.DoubleSide;
              child.visible = true;
            }
          }
        });

        this.scene.add(this.model);
        this.centerModel();
        this.setDefaultCameraZoom();

        this.uvTilingX.set(10);
        this.uvTilingY.set(10);

        if (this.selectedFabric()) {
          this.applyFabric(this.selectedFabric()!);
        }

        this.buildCategoryMeshPools();
        this.reapplyStoredStyles();

        requestAnimationFrame(() => {
          this.analyzeModel(this.model);
          this.isLoading.set(false);
        });

        if (!this.animationId) {
          this.animate();
        }
      },
      undefined,
      () => {
        this.isLoading.set(false);
      },
    );
  }

  private centerModel(): void {
    const box = new THREE.Box3().setFromObject(this.model);
    const center = box.getCenter(new THREE.Vector3());
    this.model.position.sub(center);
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

    model.traverse((child: any) => {
      if (child.isMesh) {
        meshCount++;
        const material = child.material;
        const shaderType = material.type || 'Unknown';
        const meshName = child.name || `Mesh_${meshCount}`;

        if (this.meshesInfo.length < 50) {
          this.meshesInfo.push({ name: meshName, shader: shaderType });
        }

        if (child.morphTargetInfluences && child.morphTargetDictionary) {
          const dict = child.morphTargetDictionary;
          Object.keys(dict).forEach((shapeName) => {
            this.blendShapes.push({
              meshName,
              shapeName,
              index: dict[shapeName],
              value: 0,
            });
          });
        }
      }
    });

    this.rebuildMeshList();
  }

  toggleBlendShape(meshName: string, index: number, isChecked: boolean): void {
    if (!this.model) return;

    const value = isChecked ? 1 : 0;
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name === meshName && child.morphTargetInfluences) {
        child.morphTargetInfluences[index] = value;
      }
    });

    const blendShape = this.blendShapes.find((b) => b.meshName === meshName && b.index === index);
    if (blendShape) {
      blendShape.value = value;
    }
  }

  protected setMeshVisibility(meshName: string, isVisible: boolean): void {
    if (!meshName || !this.model) return;

    this.model.traverse((child: any) => {
      if (child.isMesh && child.name && child.name === meshName) {
        child.visible = !!isVisible;
      }
    });

    if (isVisible) {
      this.enforceSingleDoubleBreasting(meshName);
    }

    this.rebuildMeshList();
  }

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

  /**
   * Enforces Single/Double breasting mutual exclusivity across the whole model.
   * When a mesh whose name contains "Double" is made visible:
   *   - all meshes with "Double" in their name → visible = true
   *   - all meshes with "Single" in their name → visible = false
   * When a mesh whose name contains "Single" is made visible, the inverse applies.
   * Meshes that contain neither keyword are left untouched.
   */
  private enforceSingleDoubleBreasting(triggerMeshName: string): void {
    if (!this.model) return;
    const upper = triggerMeshName.toUpperCase();
    const hasDouble = upper.includes('DOUBLE');
    const hasSingle = upper.includes('SINGLE');

    if (!hasDouble && !hasSingle) return;

    const showPattern = hasDouble ? 'DOUBLE' : 'SINGLE';
    const hidePattern = hasDouble ? 'SINGLE' : 'DOUBLE';

    this.model.traverse((child: any) => {
      if (!child.isMesh || !child.name) return;
      const nameUpper = child.name.toUpperCase();

      if (nameUpper.includes(showPattern)) {
        child.visible = true;
        this.explicitlyHiddenMeshes.delete(child.name);
      } else if (nameUpper.includes(hidePattern)) {
        child.visible = false;
        this.explicitlyHiddenMeshes.add(child.name);
      }
    });
  }

  private animate(timestamp?: number): void {
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));

    if (this.controls) this.controls.update();
    if (this.mixer) this.mixer.update(this.clock.getDelta());

    this.updateCameraTransition(timestamp);

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private onWindowResize(): void {
    const container = document.getElementById('model-container');
    if (!container) return;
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
      if (clickedMesh.material) {
        const randomColor = new THREE.Color(Math.random(), Math.random(), Math.random());
        clickedMesh.material.color = randomColor;
        clickedMesh.material.needsUpdate = true;
      }
    }
  }

  private shouldApplyFabricToMesh(child: any, fabric: Fabric): boolean {
    const flags = fabric.allowed_flags;
    if (!flags || Object.keys(flags).length === 0) return true;

    const allowedKeys = Object.keys(flags).filter((k) => flags[k] === true);
    if (allowedKeys.length === 0) return false;

    const meshName = (child.name || '').toLowerCase().replace(/[-_]/g, '');
    const materialName = (child.material?.name || '').toLowerCase().replace(/[-_]/g, '');
    const combined = meshName + '|' + materialName;

    return allowedKeys.some((key) => {
      const nk = key.toLowerCase().replace(/[-_]/g, '');
      return combined.includes(nk) || meshName.includes(nk) || materialName.includes(nk);
    });
  }

  protected applyFabric(fabric: Fabric): void {
    if (!this.model) {
      this.selectedFabric.set(fabric);
      return;
    }

    this.selectedFabric.set(fabric);

    if (fabric.color_code && !fabric.pattern_image) {
      this.renderer.toneMappingExposure = 0.75;
    } else {
      this.renderer.toneMappingExposure = 1.2;
    }

    if (fabric.pattern_image) {
      this.showTilingControls.set(true);
      const defaultTiling = Math.max(fabric.tiling ?? 10, 10);
      this.uvTilingX.set(defaultTiling);
      this.uvTilingY.set(defaultTiling);
    } else {
      this.showTilingControls.set(false);
    }

    if (fabric.allowed_flags && Object.keys(fabric.allowed_flags).length > 0) {
      this.applyAllowedFlags(fabric.allowed_flags);
    }

    const textureLoader = new THREE.TextureLoader();
    let loadingCount = 0;
    let loadedCount = 0;

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && fabric.pattern_image && this.shouldApplyFabricToMesh(child, fabric)) {
        loadingCount++;
      }
    });

    if (loadingCount === 0) this.isFabricLoading.set(false);

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        if (fabric.pattern_image) {
          textureLoader.load(
            fabric.pattern_image,
            (texture) => {
              texture.wrapS = THREE.RepeatWrapping;
              texture.wrapT = THREE.RepeatWrapping;
              texture.repeat.set(this.uvTilingX(), this.uvTilingY());
              (texture as any).encoding = THREE.sRGBEncoding;

              if (child.material.map) child.material.map.dispose();
              child.material.map = texture;
              child.material.color = new THREE.Color(0xffffff);
              child.material.transparent = true;
              child.material.opacity = 1.0;
              child.material.needsUpdate = true;

              loadedCount++;
              if (loadedCount === loadingCount) this.isFabricLoading.set(false);
            },
            undefined,
            () => {
              loadedCount++;
              if (loadedCount === loadingCount) this.isFabricLoading.set(false);
            },
          );
        } else if (fabric.color_code) {
          const materials: THREE.Material[] = (
            Array.isArray(child.material) ? child.material : [child.material]
          ) as THREE.Material[];

          materials.forEach((material: THREE.Material) => {
            if (!material) return;
            const materialAny = material as any;
            if (materialAny.map) { materialAny.map.dispose(); materialAny.map = null; }
            this.applySolidFabricColor(materialAny, fabric.color_code as string, child.name || 'model');
          });
        }
      }
    });

    Object.values(this.styleMeshes).forEach((styleMesh) => {
      this.applyFabricToMesh(styleMesh, fabric);
    });
  }

  protected selectFabric(fabric: Fabric): void {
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

  protected applyStyle(styleKey: string, style: Style, shouldRotate = true): void {
    if (!this.model) return;

    const normalizedStyleCategory = this.normalizeStyleCategory(styleKey);
    const previousCategoryMeshes = normalizedStyleCategory
      ? [...(this.selectedMeshesByStyle[normalizedStyleCategory] ?? [])]
      : [];

    // Meshes owned by other categories — NEVER touch these.
    const activeByOtherCategories = new Set<string>();
    Object.keys(this.selectedMeshesByStyle)
      .filter((cat) => cat !== normalizedStyleCategory)
      .forEach((cat) => {
        (this.selectedMeshesByStyle[cat] ?? []).forEach((m) => activeByOtherCategories.add(m));
      });

    // Hide ALL meshes in this category's pool upfront so no stale option lingers.
    const categoryPool =
      this.categoryMeshPools.get(normalizedStyleCategory) ??
      this.categoryMeshPools.get(styleKey) ??
      [];

    const toClear = [...new Set([...categoryPool, ...previousCategoryMeshes])];
    if (toClear.length > 0) {
      this.model.traverse((child: any) => {
        if (child.isMesh && child.name && toClear.includes(child.name)) {
          if (!activeByOtherCategories.has(child.name)) {
            child.visible = false;
            this.explicitlyHiddenMeshes.add(child.name);
          }
        }
      });
      this.selectedMeshesByStyle[normalizedStyleCategory] = [];
    }

    const currentStyles = this.selectedStyles();
    this.selectedStyles.set({ ...currentStyles, [styleKey]: style });

    // Handle sleeve for jacket: short sleeves hide cuffs; long shows them
    if (this.isSleeveCategory(styleKey) && style && style.name) {
      const nameLower = (style.name || '').toLowerCase();
      const isShort = /short|half/.test(nameLower);
      const isLong = /long/.test(nameLower);

      this.sleeveIsShort.set(!!isShort);

      if (isShort) {
        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            const n = child.name.toLowerCase();
            if (n.startsWith('cuff')) child.visible = false;
          }
        });
        this.cuffVisible.set(false);
        this.rebuildMeshList();
      }

      if (isLong) {
        this.cuffVisible.set(true);
        this.rebuildMeshList();
      }
    }

    if (shouldRotate) {
      const customAngle = this.getCustomAngleForStyle(styleKey);
      if (customAngle !== null) {
        const angleInRadians = (customAngle * Math.PI) / 180;
        this.startCameraTransition(angleInRadians);
      } else {
        const viewPosition = this.getViewPositionForStyle(styleKey);
        viewPosition === 'back' ? this.focusBackView() : this.focusFrontView();
      }
    }

    if (style.style_flags) {
      this.applyStyleFlags(style.style_flags, styleKey);
    }

    this.enforceSleeveVariantVisibility(styleKey, style);
    this.enforceCollarVariantVisibility(styleKey, style);
    this.applyJacketCombinedFlags();

    const meshUrl = this.buildCompleteMeshUrl(style);
    const slotKey = style.slot_key || styleKey;

    this.removeStyleMeshesByCategory(styleKey, slotKey);

    const hasValidMeshUrl =
      meshUrl && meshUrl !== '/storage' && meshUrl !== '/storage/' && meshUrl.includes('.glb');

    if (!hasValidMeshUrl) {
      this.removeStyleMeshBySlot(slotKey);
      return;
    }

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
        this.removeStyleMeshBySlot(slotKey);

        const styleMesh = gltf.scene;
        this.styleMeshes[slotKey] = styleMesh;
        this.styleMeshCategoryBySlot[slotKey] = this.normalizeStyleCategory(styleKey);

        const currentFabric = this.selectedFabric();
        if (currentFabric) this.applyFabricToMesh(styleMesh, currentFabric);

        this.model.add(styleMesh);
        this.enforceSleeveVariantVisibility(styleKey, style);
        this.enforceCollarVariantVisibility(styleKey, style);
      },
      undefined,
      (error) => {
        console.error(`Failed to load mesh for style "${style.name}" from URL: ${meshUrl}`, error);
      },
    );
  }

  private applyFabricToMesh(mesh: THREE.Group, fabric: Fabric): void {
    const textureLoader = new THREE.TextureLoader();

    mesh.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        if (fabric.pattern_image) {
          textureLoader.load(fabric.pattern_image, (texture) => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(this.uvTilingX(), this.uvTilingY());
            (texture as any).encoding = THREE.sRGBEncoding;

            if (child.material.map) child.material.map.dispose();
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
            if (materialAny.map) { materialAny.map.dispose(); materialAny.map = null; }
            this.applySolidFabricColor(materialAny, fabric.color_code as string, child.name || 'style');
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

    if (materialAny.color) materialAny.color.copy(linearColor);
    if (materialAny.emissive) materialAny.emissive.setHex(0x000000);

    materialAny.roughness = 1;
    materialAny.metalness = 0;
    materialAny.envMapIntensity = 0;
    materialAny.reflectivity = 0;
    materialAny.needsUpdate = true;
  }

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
    if (progress >= 1) this.cameraTransition = undefined;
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

  private getCustomAngleForStyle(category: string): number | null {
    if (!category) return null;
    const normalized = category.toLowerCase();

    if (JacketCustomization.STYLE_TO_CUSTOM_ANGLE[normalized] !== undefined) {
      return JacketCustomization.STYLE_TO_CUSTOM_ANGLE[normalized];
    }

    for (const key of Object.keys(JacketCustomization.STYLE_TO_CUSTOM_ANGLE)) {
      if (normalized.includes(key) || key.includes(normalized)) {
        return JacketCustomization.STYLE_TO_CUSTOM_ANGLE[key];
      }
    }

    return null;
  }

  private getViewPositionForStyle(category: string): 'front' | 'back' {
    if (!category) return 'front';
    const normalized = category.toLowerCase();

    if (JacketCustomization.STYLE_TO_VIEW_POSITION[normalized]) {
      return JacketCustomization.STYLE_TO_VIEW_POSITION[normalized];
    }

    for (const key of Object.keys(JacketCustomization.STYLE_TO_VIEW_POSITION)) {
      if (normalized.includes(key) || key.includes(normalized)) {
        return JacketCustomization.STYLE_TO_VIEW_POSITION[key];
      }
    }

    return 'front';
  }

  private initializeDefaultStyles(stylesMap: { [key: string]: Style[] }): void {
    const defaults: { [key: string]: Style } = {};
    Object.keys(stylesMap).forEach((category) => {
      const list = stylesMap[category];
      if (list && list.length > 0) defaults[category] = list[0];
    });

    if (Object.keys(defaults).length > 0) this.selectedStyles.set(defaults);
  }

  /**
   * Builds a per-category pool of mesh names by finding flag keys that VARY
   * across options within each category. Flags constant across all options in a
   * category are cross-garment flags and excluded, preventing cross-category
   * mesh contamination.
   */
  private buildCategoryMeshPools(): void {
    if (!this.model) return;
    const styles = this.styles();

    const allModelMeshes: string[] = [];
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) allModelMeshes.push(child.name);
    });

    this.categoryMeshPools.clear();

    Object.keys(styles).forEach((category) => {
      const options = styles[category];
      if (!options || options.length === 0) return;

      // Collect all flag keys present in any option of this category.
      const allFlagKeys = new Set<string>();
      options.forEach((s) => {
        if (s.style_flags) Object.keys(s.style_flags).forEach((k) => allFlagKeys.add(k));
      });

      // Keep only flags whose value DIFFERS between at least two options.
      // Flags with the same value in every option are cross-garment flags — excluded.
      const varyingFlagKeys: string[] = [];
      allFlagKeys.forEach((flagKey) => {
        const values = new Set(options.map((s) => s.style_flags?.[flagKey]));
        if (values.size > 1) varyingFlagKeys.push(flagKey);
      });

      // Match varying flag keys to actual mesh names in the loaded GLB.
      const pool: string[] = [];
      varyingFlagKeys.forEach((flagKey) => {
        const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');
        allModelMeshes.forEach((meshName) => {
          const nm = meshName.toLowerCase().replace(/_/g, '-');
          if (
            (nm.includes(normalizedFlag) || normalizedFlag.includes(nm)) &&
            !pool.includes(meshName)
          ) {
            pool.push(meshName);
          }
        });
      });

      this.categoryMeshPools.set(category, pool);
    });
  }

  private reapplyStoredStyles(): void {
    this.selectedMeshesByStyle = {};
    this.explicitlyHiddenMeshes.clear();
    const stored = this.selectedStyles();
    Object.keys(stored).forEach((category) => {
      const style = stored[category];
      if (style) this.applyStyle(category, style, false);
    });
  }

  /**
   * Applies cross-category jacket mesh visibility based on the currently selected
   * breasting style (single/double), lapel (notch/peak), and vent (side/center).
   *
   * Follows the exact mesh key rules from the copilot instructions:
   * - Single-breasted: hides ALL double-breasted meshes, then shows the correct single ones
   * - Double-breasted: hides ALL single-breasted meshes, then shows the correct double ones
   */
  private applyJacketCombinedFlags(): void {
    if (!this.model) return;

    const selected = this.selectedStyles();

    let breastingStyle: 'single' | 'double' | null = null;
    let lapelStyle: 'notch' | 'peak' | null = null;
    let ventStyle: 'side' | 'center' | null = null;

    // Use category key to scope detection — prevents "side" in a sleeve name
    // from being mistaken for a vent, etc.
    Object.entries(selected).forEach(([catKey, style]) => {
      if (!style) return;
      const nameLower = (style.name || '').toLowerCase();
      const keyLower = (style.key || catKey).toLowerCase();

      // Breasting: category key contains "breast" or "style", OR style name is explicit
      if (!breastingStyle && (keyLower.includes('breast') || keyLower === 'style' || keyLower === 'breasting')) {
        if (nameLower.includes('single')) breastingStyle = 'single';
        else if (nameLower.includes('double')) breastingStyle = 'double';
      }

      // Lapel: category key contains "lapel"
      if (!lapelStyle && keyLower.includes('lapel')) {
        if (nameLower.includes('notch')) lapelStyle = 'notch';
        else if (nameLower.includes('peak')) lapelStyle = 'peak';
      }

      // Vent: category key contains "vent"
      if (!ventStyle && keyLower.includes('vent')) {
        if (nameLower.includes('side')) ventStyle = 'side';
        else if (nameLower.includes('center') || nameLower.includes('centre')) ventStyle = 'center';
      }
    });

    // Fallback: scan all names if category-key detection found nothing
    if (!breastingStyle || !lapelStyle || !ventStyle) {
      Object.values(selected).forEach((style) => {
        if (!style?.name) return;
        const nameLower = style.name.toLowerCase();

        if (!breastingStyle) {
          if (nameLower.includes('single-breasted') || nameLower === 'single breasted') breastingStyle = 'single';
          else if (nameLower.includes('double-breasted') || nameLower === 'double breasted') breastingStyle = 'double';
        }
        if (!lapelStyle) {
          if (nameLower.includes('notch')) lapelStyle = 'notch';
          else if (nameLower.includes('peak')) lapelStyle = 'peak';
        }
        if (!ventStyle) {
          if (nameLower.includes('side vent') || nameLower === 'side') ventStyle = 'side';
          else if (nameLower.includes('center vent') || nameLower.includes('centre vent')) ventStyle = 'center';
        }
      });
    }

    if (!breastingStyle) return;

    const meshMap: { [key: string]: boolean } = {};

    if (breastingStyle === 'single') {
      // BUTTONS
      meshMap['2_Button'] = true;
      meshMap['5_Working_Kissing_Buttons_1'] = false;
      meshMap['4_Working_Buttons_1'] = true;
      meshMap['6_Button'] = false;

      // HIDE ALL DOUBLE BREASTED PARTS
      meshMap['Notch_Lapel_Double_Breasted'] = false;
      meshMap['Peak_Lapel_Double_Breasted'] = false;
      meshMap['Double_Breasted_Side_Vent'] = false;
      meshMap['Double_Breasted_Center_Vent'] = false;

      // LAPEL
      if (lapelStyle === 'notch') {
        meshMap['Notch_Lapel_Single_Breasted'] = true;
        meshMap['Peak_Lapel_Single_Breasted'] = false;
      } else if (lapelStyle === 'peak') {
        meshMap['Peak_Lapel_Single_Breasted'] = true;
        meshMap['Notch_Lapel_Single_Breasted'] = false;
      }

      // VENT
      if (ventStyle === 'side') {
        meshMap['Single_Breasted_Side_Vent'] = true;
        meshMap['Single_Breasted_Center_Vent'] = false;
      } else if (ventStyle === 'center') {
        meshMap['Single_Breasted_Center_Vent'] = true;
        meshMap['Single_Breasted_Side_Vent'] = false;
      }
    } else if (breastingStyle === 'double') {
      // BUTTONS
      meshMap['6_Button'] = true;
      meshMap['2_Button'] = false;
      meshMap['5_Working_Kissing_Buttons_1'] = true;
      meshMap['4_Working_Buttons_1'] = false;

      // HIDE ALL SINGLE BREASTED PARTS
      meshMap['Notch_Lapel_Single_Breasted'] = false;
      meshMap['Peak_Lapel_Single_Breasted'] = false;
      meshMap['Single_Breasted_Side_Vent'] = false;
      meshMap['Single_Breasted_Center_Vent'] = false;

      // LAPEL
      if (lapelStyle === 'notch') {
        meshMap['Notch_Lapel_Double_Breasted'] = true;
        meshMap['Peak_Lapel_Double_Breasted'] = false;
      } else if (lapelStyle === 'peak') {
        meshMap['Peak_Lapel_Double_Breasted'] = true;
        meshMap['Notch_Lapel_Double_Breasted'] = false;
      }

      // VENT
      if (ventStyle === 'side') {
        meshMap['Double_Breasted_Side_Vent'] = true;
        meshMap['Double_Breasted_Center_Vent'] = false;
      } else if (ventStyle === 'center') {
        meshMap['Double_Breasted_Center_Vent'] = true;
        meshMap['Double_Breasted_Side_Vent'] = false;
      }
    }

    this.model.traverse((child: any) => {
      if (!child.isMesh || !child.name) return;
      const meshName = child.name.toLowerCase().replace(/_/g, '-');

      for (const [key, shouldShow] of Object.entries(meshMap)) {
        const normalizedKey = key.toLowerCase().replace(/_/g, '-');
        if (meshName.includes(normalizedKey) || normalizedKey.includes(meshName)) {
          child.visible = shouldShow;
          if (shouldShow) {
            this.explicitlyHiddenMeshes.delete(child.name);
          } else {
            this.explicitlyHiddenMeshes.add(child.name);
          }
          break;
        }
      }
    });

    this.rebuildMeshList();
  }

  private applyStyleFlags(styleFlags: { [key: string]: boolean }, styleCategory?: string): void {
    if (!this.model) return;
    const normalizedStyleCategory = this.normalizeStyleCategory(styleCategory);

    // Get this category's pre-computed mesh pool — the ONLY meshes this category controls.
    const categoryPool = normalizedStyleCategory
      ? (this.categoryMeshPools.get(normalizedStyleCategory) ??
          this.categoryMeshPools.get(styleCategory ?? '') ??
          [])
      : [];

    const previousCategoryMeshes = normalizedStyleCategory
      ? [...(this.selectedMeshesByStyle[normalizedStyleCategory] ?? [])]
      : [];

    // Meshes owned by OTHER categories — NEVER touch.
    const otherCategoryMeshes = new Set<string>();
    Object.keys(this.selectedMeshesByStyle)
      .filter((cat) => cat !== normalizedStyleCategory)
      .forEach((cat) => {
        (this.selectedMeshesByStyle[cat] ?? []).forEach((m) => otherCategoryMeshes.add(m));
      });

    // From the new style's TRUE flags, find which pool meshes should be visible.
    const meshesToShow: string[] = [];
    Object.keys(styleFlags)
      .filter((key) => styleFlags[key] === true)
      .forEach((flagKey) => {
        const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');
        categoryPool.forEach((meshName) => {
          const nm = meshName.toLowerCase().replace(/_/g, '-');
          if (
            (nm.includes(normalizedFlag) || normalizedFlag.includes(nm)) &&
            !meshesToShow.includes(meshName)
          ) {
            meshesToShow.push(meshName);
          }
        });
      });

    // Apply visibility ONLY within the category pool — nothing outside is ever touched.
    this.model.traverse((child: any) => {
      if (!child.isMesh || !child.name) return;
      if (otherCategoryMeshes.has(child.name)) return;
      if (!categoryPool.includes(child.name)) return;

      const shouldShow = meshesToShow.includes(child.name);
      child.visible = shouldShow;
      if (shouldShow) this.explicitlyHiddenMeshes.delete(child.name);
      else this.explicitlyHiddenMeshes.add(child.name);
    });

    // Enforce Single/Double breasting visibility for any mesh that was turned on.
    const breastingTrigger = meshesToShow.find((m) => {
      const u = m.toUpperCase();
      return u.includes('DOUBLE') || u.includes('SINGLE');
    });
    if (breastingTrigger) {
      this.enforceSingleDoubleBreasting(breastingTrigger);
    }

    // Apply morph targets across the model (blend shapes, visibility-safe).
    this.model.traverse((child: any) => {
      if (child.isMesh && child.morphTargetDictionary && child.morphTargetInfluences) {
        const dict = child.morphTargetDictionary;
        Object.keys(styleFlags).forEach((flagKey) => {
          const flagValue = styleFlags[flagKey];
          if (dict[flagKey] !== undefined) {
            child.morphTargetInfluences[dict[flagKey]] = flagValue ? 1 : 0;
          }
        });
      }
    });

    // Update ownership tracking for this category.
    if (normalizedStyleCategory) {
      this.selectedMeshesByStyle[normalizedStyleCategory] = meshesToShow.filter(
        (m) => !otherCategoryMeshes.has(m),
      );
    }

    // Sync explicitlyHiddenMeshes.
    previousCategoryMeshes.forEach((m) => {
      if (!meshesToShow.includes(m)) this.explicitlyHiddenMeshes.add(m);
    });
    meshesToShow.forEach((m) => this.explicitlyHiddenMeshes.delete(m));

    this.rebuildMeshList();
  }

  private normalizeStyleCategory(styleCategory?: string): string {
    return (styleCategory ?? '').trim().toLowerCase();
  }

  private isSleeveCategory(styleKey: string): boolean {
    const normalized = this.normalizeStyleCategory(styleKey);
    return normalized === 'sleeve' || normalized === 'sleeves';
  }

  private isCollarCategory(styleKey: string): boolean {
    const normalized = this.normalizeStyleCategory(styleKey);
    return normalized === 'collar' || normalized === 'collars';
  }

  private enforceSleeveVariantVisibility(styleKey: string, style: Style): void {
    if (!this.model || !this.isSleeveCategory(styleKey)) return;

    const styleName = (style?.name ?? '').toLowerCase();
    const isShort = /short|half/.test(styleName);
    const isLong = /long/.test(styleName);

    if (!isShort && !isLong) return;

    this.model.traverse((child: any) => {
      if (!child.isMesh || !child.name) return;
      const meshName = child.name.toLowerCase().replace(/_/g, '-');

      if (isShort) {
        if (meshName.includes('sleeve') && (meshName.includes('long') || meshName.includes('full'))) {
          child.visible = false;
        }
        if (meshName.includes('cuff')) child.visible = false;
      }

      if (isLong) {
        if (meshName.includes('sleeve') && (meshName.includes('short') || meshName.includes('half'))) {
          child.visible = false;
        }
      }
    });

    if (isShort) {
      Object.keys(this.styleMeshes)
        .filter((slotKey) => this.normalizeStyleCategory(slotKey).includes('cuff'))
        .forEach((slotKey) => this.removeStyleMeshBySlot(slotKey));
      this.cuffVisible.set(false);
    }

    if (isLong) this.cuffVisible.set(true);
  }

  private enforceCollarVariantVisibility(styleKey: string, style: Style): void {
    if (!this.model || !this.isCollarCategory(styleKey)) return;

    const allCollarMeshes: string[] = [];
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        const meshName = child.name.toLowerCase().replace(/_/g, '-');
        if (meshName.includes('collar')) allCollarMeshes.push(child.name);
      }
    });

    this.model.traverse((child: any) => {
      if (child.isMesh && child.name && allCollarMeshes.includes(child.name)) {
        child.visible = false;
      }
    });

    if (style.style_flags) {
      const trueFlagKeys = Object.keys(style.style_flags).filter(
        (key) => style.style_flags![key] === true,
      );

      trueFlagKeys.forEach((flagKey) => {
        const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');
        this.model.traverse((child: any) => {
          if (child.isMesh && child.name) {
            const meshName = child.name.toLowerCase().replace(/_/g, '-');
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
    if (!normalizedCategory) return;

    Object.keys(this.styleMeshCategoryBySlot)
      .filter((slotKey) => {
        if (exceptSlotKey && slotKey === exceptSlotKey) return false;
        return this.styleMeshCategoryBySlot[slotKey] === normalizedCategory;
      })
      .forEach((slotKey) => this.removeStyleMeshBySlot(slotKey));
  }

  private applyAccumulatedStyleFlags(excludeCategory?: string, excludeMeshes: string[] = []): void {
    if (!this.model) return;

    const selected = this.selectedStyles();
    const mergedTrueFlags: { [key: string]: boolean } = {};

    Object.keys(selected).forEach((styleKey) => {
      const style = selected[styleKey];
      if (style?.style_flags) {
        Object.keys(style.style_flags).forEach((flagKey) => {
          if (style.style_flags![flagKey] === true) mergedTrueFlags[flagKey] = true;
        });
      }
    });

    if (Object.keys(mergedTrueFlags).length === 0) return;

    const allModelMeshes: string[] = [];
    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) allModelMeshes.push(child.name);
    });

    const meshesToShow: string[] = [];
    Object.keys(mergedTrueFlags).forEach((flagKey) => {
      const normalizedFlag = flagKey.toLowerCase().replace(/_/g, '-');
      allModelMeshes.forEach((meshName) => {
        const normalizedMeshName = meshName.toLowerCase().replace(/_/g, '-');
        if (
          normalizedMeshName === normalizedFlag ||
          normalizedMeshName.includes(normalizedFlag) ||
          normalizedFlag.includes(normalizedMeshName)
        ) {
          if (!meshesToShow.includes(meshName)) meshesToShow.push(meshName);
        }
      });
    });

    this.model.traverse((child: any) => {
      if (child.isMesh && child.name) {
        if (excludeMeshes.includes(child.name)) return;
        // Never re-show a mesh that was explicitly hidden by a style replacement.
        if (this.explicitlyHiddenMeshes.has(child.name)) return;
        if (meshesToShow.includes(child.name)) child.visible = true;
      }
    });

    Object.keys(selected).forEach((styleKey) => {
      const style = selected[styleKey];
      if (style && this.isSleeveCategory(styleKey)) this.enforceSleeveVariantVisibility(styleKey, style);
      if (style && this.isCollarCategory(styleKey)) this.enforceCollarVariantVisibility(styleKey, style);
    });
  }

  private applyAllowedFlags(allowedFlags: { [key: string]: boolean }): void {
    if (!this.model) return;

    this.model.traverse((child: any) => {
      if (child.isMesh && child.morphTargetDictionary && child.morphTargetInfluences) {
        const dict = child.morphTargetDictionary;
        Object.keys(allowedFlags).forEach((flagKey) => {
          const flagValue = allowedFlags[flagKey];
          if (dict[flagKey] !== undefined) {
            child.morphTargetInfluences[dict[flagKey]] = flagValue ? 1 : 0;
          }
        });
      }
    });
  }

  protected updateTiling(axis: 'x' | 'y', value: number): void {
    void axis;
    this.uvTilingX.set(value);
    this.uvTilingY.set(value);

    const fabric = this.selectedFabric();
    if (fabric && fabric.pattern_image) this.applyFabricTexture();
  }

  private applyFabricTexture(): void {
    const fabric = this.selectedFabric();
    if (!this.model || !fabric || !fabric.pattern_image) return;

    this.isFabricLoading.set(true);
    const textureLoader = new THREE.TextureLoader();
    let loadingCount = 0;
    let loadedCount = 0;

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) loadingCount++;
    });

    this.model.traverse((child: any) => {
      if (child.isMesh && child.material && this.shouldApplyFabricToMesh(child, fabric)) {
        textureLoader.load(
          fabric.pattern_image!,
          (texture) => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(this.uvTilingX(), this.uvTilingY());
            (texture as any).encoding = THREE.sRGBEncoding;

            if (child.material.map) child.material.map.dispose();
            child.material.map = texture;
            child.material.color = new THREE.Color(0xffffff);
            child.material.needsUpdate = true;

            loadedCount++;
            if (loadedCount === loadingCount) this.isFabricLoading.set(false);
          },
          undefined,
          () => {
            loadedCount++;
            if (loadedCount === loadingCount) this.isFabricLoading.set(false);
          },
        );
      }
    });
  }
}
