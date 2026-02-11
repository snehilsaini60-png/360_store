import { Component, input, output } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'customization-dialog',
  templateUrl: './customization-dialog.html',
  styleUrl: './customization-dialog.scss'
})
export class CustomizationDialogComponent {
  open = input<boolean>(false);
  close = output<void>();

  constructor(private router: Router) {}

  protected onClose(): void {
    this.close.emit();
  }

  protected navigateToCustomization(type: string): void {
    console.log(type);
    
    this.router.navigate([`/customization/${type}`]);
    this.onClose();
  }
}
