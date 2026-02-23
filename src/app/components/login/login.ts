import { Component, inject, signal } from '@angular/core';
import { LoginService } from '../../services/login.service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import type { LoginResponse } from '../../models/login.model';
import { ShowroomAssetService } from '../../services/showroom-asset.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './login.html',
    styleUrl: './login.scss'
})
export class LoginComponent {
    loginService = inject(LoginService);
    router = inject(Router);
    private assetService = inject(ShowroomAssetService);
    private errorSignal = signal<string | null>(null);

    /** When false, login form is hidden and only background splash is visible. */
    protected showForm = signal(true);
    protected error = this.errorSignal;

    constructor() {
        if (localStorage.getItem('token')) {
            this.router.navigate(['/']);
        }
    }

    onSubmit(): void {
        if (this.loginService.form.invalid) return;

        this.showForm.set(false);
        this.errorSignal.set(null);

        this.loginService.login().subscribe({
            next: async (res: LoginResponse) => {
                if (res && res.success && res.data && res.data.token) {
                    localStorage.setItem('token', res.data.token);
                    localStorage.setItem('role', res.data.role || '');
                    const imageQuality = this.detectImageQuality();
                    await this.assetService.preloadAll(imageQuality);
                    this.router.navigate(['/']);
                } else {
                    this.errorSignal.set(res?.message || 'Invalid response from server.');
                    this.showForm.set(true);
                }
            },
            error: () => {
                this.errorSignal.set('Login failed. Please check your credentials.');
                this.showForm.set(true);
            }
        });
    }

    protected onRetry(): void {
        this.errorSignal.set(null);
        this.showForm.set(true);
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
