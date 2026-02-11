import { Component, inject, signal } from '@angular/core';
import { LoginService } from '../../services/login.service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import type { LoginResponse } from '../../models/login.model';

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
    private loadingSignal = signal(false);
    private errorSignal = signal<string | null>(null);
    loading = this.loadingSignal;
    error = this.errorSignal;

    constructor() {
        // If already logged in, redirect to showroom
        if (localStorage.getItem('token')) {
            this.router.navigate(['/']);
        }
    }

    onSubmit() {
        if (this.loginService.form.invalid) return;

        this.loadingSignal.set(true);
        this.errorSignal.set(null);

        this.loginService.login().subscribe({
            next: (res: LoginResponse) => {
                if (res && res.success && res.data && res.data.token) {
                    localStorage.setItem('token', res.data.token);
                    this.router.navigate(['/']);
                } else {
                    this.errorSignal.set(res?.message || 'Invalid response from server.');
                }
                this.loadingSignal.set(false);
            },
            error: (_err: unknown) => {
                this.errorSignal.set('Login failed. Please check your credentials.');
                this.loadingSignal.set(false);
            }
        });
    }
}
