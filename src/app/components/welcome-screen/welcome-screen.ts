import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ShowroomAssetService } from '../../services/showroom-asset.service';
import { ProductService } from '../../services/product.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-welcome-screen',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './welcome-screen.html',
  styleUrls: ['./welcome-screen.scss']
})
export class WelcomeScreen implements OnInit {
  private readonly assetService = inject(ShowroomAssetService);
  private readonly productService = inject(ProductService);
  private readonly router = inject(Router);

  protected loading = signal(true);
  protected message = signal('Loading content, please wait...');

  private imageQuality: '4K' | '8K' = this.detectImageQuality();

  ngOnInit(): void {
    void this.loadResources();
  }

  private async loadResources(): Promise<void> {
    try {
      // preload assets for showroom
      await this.assetService.preloadAll(this.imageQuality);
      // warm up product data so that showroom can render quickly
      await firstValueFrom(this.productService.getCategoriesWithProducts());

      // hide loader first
      this.loading.set(false);
      
      // then wait 3 seconds before redirecting to showroom
      await new Promise(resolve => setTimeout(resolve, 3000));
      this.router.navigate(['/']);
    } catch (err) {
      console.error('Resource loading failed in welcome screen', err);
      this.message.set('Unable to load required content. Please check your network connection.');
      // keep loading flag true so spinner stays visible and no redirect
    }
  }

  private detectImageQuality(): '4K' | '8K' {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    if (!isIOS) return '8K';
    const match = ua.match(/OS (\d+)_/);
    if (match && parseInt(match[1], 10) <= 14) return '4K';
    const sw = window.screen.width * (window.devicePixelRatio || 1);
    const sh = window.screen.height * (window.devicePixelRatio || 1);
    return sw < 1125 || sh < 2436 ? '4K' : '8K';
  }
}
