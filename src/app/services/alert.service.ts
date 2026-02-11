import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AlertService {
  public errorMessage = '';
  public warningMessage = '';
  public successMessage = '';

  error(message: string) {
    if (message) {
      this.errorMessage = message;
      this.warningMessage = '';
      this.successMessage = '';
    }
    setTimeout(() => this.clear(), 3000);
  }

  success(message: string) {
    this.errorMessage = '';
    this.warningMessage = '';
    this.successMessage = message;
    setTimeout(() => this.clear(), 3000);
  }

  private clear() {
    this.errorMessage = '';
    this.warningMessage = '';
    this.successMessage = '';
  }
}
