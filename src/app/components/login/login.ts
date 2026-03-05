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
    /** Shows a spinner overlay while the authentication/network flow is in progress */
    protected showLoader = signal(false);
    protected error = this.errorSignal;

    constructor() {
        if (localStorage.getItem('token')) {
            // if assets haven't been preloaded yet we want to hit the welcome
            // screen so the loader runs and network content is fetched. otherwise
            // go straight to showroom.
            if (!this.assetService.isPreloaded()) {
                this.router.navigate(['/welcome']);
            } else {
                this.router.navigate(['/']);
            }
        }
    }

    onSubmit(): void {
        if (this.loginService.form.invalid) return;

        // immediately hide form and show loader spinner
        this.showForm.set(false);
        this.showLoader.set(true);
        this.errorSignal.set(null);

        this.loginService.login().subscribe({
            next: async (res: LoginResponse) => {
                if (res && res.success && res.data && res.data.token) {
                    localStorage.setItem('token', res.data.token);
                    localStorage.setItem('role', res.data.role || '');
                    // route to welcome screen which will handle asset/network loading
                    this.router.navigate(['/welcome']);
                } else {
                    this.errorSignal.set(res?.message || 'Invalid response from server.');
                    this.showForm.set(true);
                    this.showLoader.set(false);
                }
            },
            error: () => {
                this.errorSignal.set('Login failed. Please check your credentials.');
                this.showForm.set(true);
                this.showLoader.set(false);
            }
        });
    }

    protected onRetry(): void {
        this.errorSignal.set(null);
        this.showForm.set(true);
        this.showLoader.set(false);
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
