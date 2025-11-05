import { AfterViewInit, Component, signal } from '@angular/core';

import * as PANOLENS from 'panolens';

import { environment } from '../../../environments/environment';
import { DetailDialog, ProductDetail } from '../detail-dialog/detail-dialog';
import { Category, Product } from '../../models/product.model';

@Component({

  selector: 'app-showroom',

  templateUrl: './showroom.html',

  styleUrls: ['./showroom.scss'],

  imports: [DetailDialog]

})

export class Showroom implements AfterViewInit {
  private imgBase = environment.panoramaImageBasePath;
  protected showPopup: boolean = false;
  protected showDialog = signal(false);
  protected productData = signal<ProductDetail>({
    productCode: '',
    productId: '',
    description: '',
    content: '',
    images: []
  });

  protected categories = signal<Category[]>([
    {
      id: 'tab-1',
      name: 'Silk Ties',
      products: [
        {
          id: 'SDT-01',
          code: 'SDT-01',
          name: 'Silk Tie Classic',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png', './images/image1.png'],
          description: 'Premium silk tie with elegant design',
          content: 'Made from 100% pure silk with intricate weaving patterns. Perfect for formal occasions and business meetings.'
        },
        {
          id: 'SDT-02',
          code: 'SDT-02',
          name: 'Silk Tie Premium',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png'],
          description: 'Luxury silk tie with modern pattern',
          content: 'Handcrafted from finest silk materials with contemporary design elements.'
        },
        {
          id: 'SDT-03',
          code: 'SDT-03',
          name: 'Silk Tie Royal',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png'],
          description: 'Royal collection silk tie',
          content: 'Exclusive design from our royal collection, perfect for distinguished gentlemen.'
        },
        {
          id: 'SDT-04',
          code: 'SDT-04',
          name: 'Silk Tie Vintage',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png', './images/image1.png'],
          description: 'Vintage inspired silk tie',
          content: 'Classic vintage design with modern silk quality.'
        },
        {
          id: 'SDT-05',
          code: 'SDT-05',
          name: 'Silk Tie Executive',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png'],
          description: 'Executive collection silk tie',
          content: 'Designed for the modern executive with refined taste.'
        },
        {
          id: 'SDT-06',
          code: 'SDT-06',
          name: 'Silk Tie Elegant',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png'],
          description: 'Elegant silk tie for special occasions',
          content: 'Perfect for weddings, galas, and special events.'
        },
        {
          id: 'SDT-07',
          code: 'SDT-07',
          name: 'Silk Tie Contemporary',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png'],
          description: 'Contemporary design silk tie',
          content: 'Modern patterns with traditional silk craftsmanship.'
        },
        {
          id: 'SDT-08',
          code: 'SDT-08',
          name: 'Silk Tie Luxury',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png', './images/image1.png'],
          description: 'Luxury collection silk tie',
          content: 'From our luxury collection with premium silk quality.'
        },
        {
          id: 'SDT-09',
          code: 'SDT-09',
          name: 'Silk Tie Heritage',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png'],
          description: 'Heritage collection silk tie',
          content: 'Traditional designs passed down through generations.'
        },
        {
          id: 'SDT-10',
          code: 'SDT-10',
          name: 'Silk Tie Signature',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png'],
          description: 'Signature collection silk tie',
          content: 'Our signature design with unique silk blend.'
        },
        {
          id: 'SDT-11',
          code: 'SDT-11',
          name: 'Silk Tie Prestige',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png', './images/image1.png'],
          description: 'Prestige collection silk tie',
          content: 'Prestigious design for the distinguished professional.'
        },
        {
          id: 'SDT-12',
          code: 'SDT-12',
          name: 'Silk Tie Imperial',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png'],
          description: 'Imperial collection silk tie',
          content: 'Imperial elegance with finest silk materials.'
        },
        {
          id: 'SDT-13',
          code: 'SDT-13',
          name: 'Silk Tie Artisan',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png'],
          description: 'Artisan crafted silk tie',
          content: 'Handcrafted by master artisans with attention to detail.'
        },
        {
          id: 'SDT-14',
          code: 'SDT-14',
          name: 'Silk Tie Masterpiece',
          category: 'Silk Ties',
          image: './images/image1.png',
          images: ['./images/image1.png', './images/image2.png', './images/image1.png'],
          description: 'Masterpiece collection silk tie',
          content: 'A true masterpiece in silk tie craftsmanship.'
        }
      ]
    },
    {
      id: 'tab-2',
      name: 'Italian Ties',
      products: [
        {
          id: 'IDT-01',
          code: 'IDT-01',
          name: 'Italian Tie Classic',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png', './images/image2.png'],
          description: 'Authentic Italian tie design',
          content: 'Imported from Italy with traditional craftsmanship and premium materials.'
        },
        {
          id: 'IDT-02',
          code: 'IDT-02',
          name: 'Italian Tie Milan',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png'],
          description: 'Milan fashion inspired tie',
          content: 'Inspired by Milan fashion week with contemporary Italian style.'
        },
        {
          id: 'IDT-03',
          code: 'IDT-03',
          name: 'Italian Tie Roma',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png'],
          description: 'Roma collection Italian tie',
          content: 'Classic Roma design with elegant Italian flair.'
        },
        {
          id: 'IDT-04',
          code: 'IDT-04',
          name: 'Italian Tie Venezia',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png', './images/image2.png'],
          description: 'Venezia inspired Italian tie',
          content: 'Inspired by the romantic city of Venice with rich colors.'
        },
        {
          id: 'IDT-05',
          code: 'IDT-05',
          name: 'Italian Tie Firenze',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png'],
          description: 'Firenze collection Italian tie',
          content: 'Florence-inspired design with artistic Italian patterns.'
        },
        {
          id: 'IDT-06',
          code: 'IDT-06',
          name: 'Italian Tie Napoli',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png'],
          description: 'Napoli style Italian tie',
          content: 'Southern Italian charm with vibrant design elements.'
        },
        {
          id: 'IDT-07',
          code: 'IDT-07',
          name: 'Italian Tie Torino',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png'],
          description: 'Torino collection Italian tie',
          content: 'Sophisticated design from the fashion capital of Turin.'
        },
        {
          id: 'IDT-08',
          code: 'IDT-08',
          name: 'Italian Tie Genova',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png', './images/image2.png'],
          description: 'Genova inspired Italian tie',
          content: 'Maritime elegance inspired by the port city of Genoa.'
        },
        {
          id: 'IDT-09',
          code: 'IDT-09',
          name: 'Italian Tie Verona',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png'],
          description: 'Verona romantic collection',
          content: 'Romantic design inspired by the city of Romeo and Juliet.'
        },
        {
          id: 'IDT-10',
          code: 'IDT-10',
          name: 'Italian Tie Bologna',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png'],
          description: 'Bologna traditional tie',
          content: 'Traditional Italian design with rich cultural heritage.'
        },
        {
          id: 'IDT-11',
          code: 'IDT-11',
          name: 'Italian Tie Palermo',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png', './images/image2.png'],
          description: 'Palermo collection Italian tie',
          content: 'Sicilian style with vibrant Mediterranean colors.'
        },
        {
          id: 'IDT-12',
          code: 'IDT-12',
          name: 'Italian Tie Trieste',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png'],
          description: 'Trieste elegant tie',
          content: 'Elegant design from the Adriatic coastal city.'
        },
        {
          id: 'IDT-13',
          code: 'IDT-13',
          name: 'Italian Tie Pisa',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png'],
          description: 'Pisa classic Italian tie',
          content: 'Classic Italian style with Tuscan influences.'
        },
        {
          id: 'IDT-14',
          code: 'IDT-14',
          name: 'Italian Tie Capri',
          category: 'Italian Ties',
          image: './images/image2.png',
          images: ['./images/image2.png', './images/image1.png', './images/image2.png'],
          description: 'Capri luxury collection',
          content: 'Luxury island-inspired design with premium Italian silk.'
        }
      ]
    }
  ]);

  protected currentCategoryId = signal<string>('tab-1');

  protected get currentCategory(): Category | undefined {
    return this.categories().find(c => c.id === this.currentCategoryId());
  }

  private viewer: any = null;

  private panoramas: Record<string, any> = {};


  async ngAfterViewInit(): Promise<void> {

    try {

      await this.preloadImages();

      this.initPanoramaViewer();

      this.initTabFunctionality();

      this.initToggleButton();

    } catch (err) {

      console.error('Failed to initialize panorama viewer', err);

    }

  }

  private preloadImages(): Promise<void> {
    console.log(this.imgBase, "imgBase");

    const images = [
      `${this.imgBase}images/Hotspot-01-Final.jpg`,
      `${this.imgBase}images/Hotspot-02-Final.jpg`,
      `${this.imgBase}images/Hotspot-03-Final.jpg`,
      `${this.imgBase}images/Hotspot-04-Final.jpg`
    ];

    const promises = images.map(src => {

      return new Promise<void>((resolve, reject) => {

        const img = new Image();

        img.onload = () => resolve();

        img.onerror = reject;

        img.src = src;

      });

    });

    return Promise.all(promises).then(() => { });

  }

  private initPanoramaViewer(): void {

    const container = document.getElementById('viewer-container');

    if (!container) return;

    this.viewer = new (PANOLENS as any).Viewer({
      container,
      autoRotate: false,
      controlBar: false
    });

    // 1️⃣ Create all panoramas

    this.panoramas = {
      Hotspot01: new (PANOLENS as any).ImagePanorama(`${this.imgBase}images/Hotspot-01-Final.jpg`),
      Hotspot02: new (PANOLENS as any).ImagePanorama(`${this.imgBase}images/Hotspot-02-Final.jpg`),
      Hotspot03: new (PANOLENS as any).ImagePanorama(`${this.imgBase}images/Hotspot-03-Final.jpg`),
      Hotspot04: new (PANOLENS as any).ImagePanorama(`${this.imgBase}images/Hotspot-04-Final.jpg`)
    };

    Object.values(this.panoramas).forEach((p: any) => this.viewer.add(p));
    this.viewer.setPanorama(this.panoramas['Hotspot01']);
    // Add event listeners to track hotspot changes
    Object.keys(this.panoramas).forEach((key) => {
      this.panoramas[key].addEventListener('enter', () => {
        console.log(`🎯 Current Hotspot: ${key}`);
      });
    });

    // 2️⃣ Add btn1 Infospot (button) on Hotspot01 to go to Hotspot02
    const gotoHotspot2 = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    gotoHotspot2.position.set(100, -100, -5000);
    gotoHotspot2.addEventListener('click', () => this.goToPanorama('Hotspot02'));

    this.panoramas['Hotspot01'].add(gotoHotspot2);

    // 2️⃣ Add btn2 Infospot (button) on Hotspot02 to go to Hotspot01
    const gotoHotspot4 = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    gotoHotspot4.position.set(-5000, 100, 500);
    gotoHotspot4.addEventListener('click', () => this.goToPanorama('Hotspot04'));

    this.panoramas['Hotspot01'].add(gotoHotspot4);
    Object.values(this.panoramas).forEach((p: any) => this.viewer.add(p));
    this.viewer.setPanorama(this.panoramas['Hotspot01']);

    // 2️⃣ Add btn2 Infospot (button) on Hotspot02 to go to Hotspot01
    const gotoHotspot1 = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    gotoHotspot1.position.set(-5000, 100, 500);
    gotoHotspot1.addEventListener('click', () => this.goToPanorama('Hotspot01'));

    this.panoramas['Hotspot02'].add(gotoHotspot1);





    // 2️⃣ Add btn4 Infospot (button) on Hotspot02 to go to Hotspot01
    const gotoHotspot1a = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    gotoHotspot1a.position.set(-5000, 100, 500);
    gotoHotspot1a.addEventListener('click', () => this.goToPanorama('Hotspot01'));

    this.panoramas['Hotspot04'].add(gotoHotspot1a);


    // 2️⃣ Add btn5 Infospot (button) on Hotspot02 to go to Hotspot01
    const gotoHotspot3 = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    gotoHotspot3.position.set(100, -100, -5000);
    gotoHotspot3.addEventListener('click', () => this.goToPanorama('Hotspot04'));

    this.panoramas['Hotspot03'].add(gotoHotspot3);

    // 2️⃣ Add btn6 Infospot (button) on Hotspot02 to go to Hotspot01
    const gotoHotspota3 = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    gotoHotspota3.position.set(100, -100, 5000);
    gotoHotspota3.addEventListener('click', () => this.goToPanorama('Hotspot03'));

    this.panoramas['Hotspot04'].add(gotoHotspota3);



        // 2️⃣ Add btn6 Infospot (button) on Hotspot02 to go to Hotspot01
    const backToHotspot1 = new PANOLENS.Infospot(400, PANOLENS.DataImage.Arrow);
    // x,y,z 
    
    backToHotspot1.position.set(20, 2, 10);
    
    backToHotspot1.addHoverText('Pants', 30);
    // X Left / Right 10000 to -10000
    // Y Up / Down +2000 / -2000
    // Z Forward / Backward 10000 to -10000
    
    backToHotspot1.element.classList.add('shirt-label');
    backToHotspot1.element.id = "pantSection";
    backToHotspot1.addEventListener('click', () => this.goToPanorama('Hotspot01'));

    this.panoramas['Hotspot01'].add(backToHotspot1);
    // 3️⃣ Add return button on Hotspot02 to go back to Hotspot01



    // this.panoramas['Hotspot01'].add(shirtHotspot);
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

  private goToPanorama(hotspot: string): void {
    const container = document.getElementById('viewer-container');
    if (!container || !this.viewer || !this.panoramas[hotspot]) return;

    console.log(`🚀 Navigating to: ${hotspot}`);

    // Add fade-out class
    container.classList.add('fade-out');

    // Wait for fade-out to complete (500ms) before switching panorama
    setTimeout(() => {
      this.viewer.setPanorama(this.panoramas[hotspot]);

      // Add fade-in effect after changing panorama
      container.classList.remove('fade-out');
      container.classList.add('fade-in');

      // Remove fade-in after animation completes
      setTimeout(() => container.classList.remove('fade-in'), 250);
    }, 250);
  }

  private setupPopupAndButton(): void {
    const popup = document.getElementById('popup');
    const showButton = document.getElementById('pantSection');
    if (showButton) {
      showButton.style.display = 'none';
    }

    this.panoramas['Hotspot01'].addEventListener('enter', () => {
      const newShowButton = document.getElementById('pantSection');
      if (newShowButton) {
        newShowButton.style.display = 'block';
      }
    });

    this.panoramas['Hotspot01'].addEventListener('leave', () => {

      const newShowButton = document.getElementById('pantSection');

      if (newShowButton) {

        newShowButton.style.display = 'none';

      }

      if (popup) popup.style.display = 'none';

    });

    ['Hotspot02', 'Hotspot03', 'Hotspot04'].forEach(key => {

      this.panoramas[key].addEventListener('enter', () => {

        const newShowButton = document.getElementById('pantSection');

        if (newShowButton) newShowButton.style.display = 'none';

      });

    });

    if (showButton) {

      showButton.addEventListener('click', () => {

        if (popup) popup.style.display = 'block';

      });

    }

    if (popup) {

      const close = popup.querySelector('.close');

      if (close) {

        close.addEventListener('click', () => (popup.style.display = 'none'));

      }

    }

  }

  // Tab functionality (converted from jQuery)
  private initTabFunctionality(): void {
    const tabItems = document.querySelectorAll('ul.tabs li');

    tabItems.forEach((tabItem) => {
      tabItem.addEventListener('click', () => {
        const tabId = tabItem.getAttribute('data-tab');

        if (!tabId) return;

        // Update the current category signal
        this.currentCategoryId.set(tabId);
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

  protected openProductDialog(product: Product): void {
    const productDetail: ProductDetail = {
      productCode: product.code,
      productId: product.id,
      description: product.description,
      content: product.content,
      images: product.images
    };
    this.productData.set(productDetail);
    this.showDialog.set(true);
  }

  protected closeProductDialog(): void {
    this.showDialog.set(false);
  }

}

