import { Component, output, input } from '@angular/core';

export interface ProductDetail {
  productCode: string;
  productId: string;
  description: string;
  content: string;
  images: string[];
}

@Component({
  selector: 'app-detail-dialog',
  imports: [],
  templateUrl: './detail-dialog.html',
  styleUrl: './detail-dialog.scss',
})
export class DetailDialog {
  // Input for product data
  product = input<ProductDetail>({
    productCode: 'SDT - 01',
    productId: 'EK345375',
    description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    content: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    images: [
      './images/show-image.png',
      './images/part1.png',
      './images/part2.png',
      './images/part3.png',
      './images/part2.png'
    ]
  });

  // Output event for closing dialog
  close = output<void>();

  // Current image tracking
  currentIndex = 0;

  // Computed properties
  get images(): string[] {
    return this.product().images;
  }

  get currentImage(): string {
    return this.images[this.currentIndex];
  }

  get productCode(): string {
    return this.product().productCode;
  }

  get productId(): string {
    return this.product().productId;
  }

  get description(): string {
    return this.product().description;
  }

  get content(): string {
    return this.product().content;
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

  // Close the dialog
  closeDialog(): void {
    this.close.emit();
  }
}
