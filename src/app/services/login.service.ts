import { Injectable } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ValidatorFn, AbstractControl } from '@angular/forms';
import { LoginRequest, LoginResponse } from '../models/login.model';
import { Observable } from 'rxjs';
import { AppSetting } from '../config/app-setting';
import { HttpService } from './http.service';

@Injectable({ providedIn: 'root' })
export class LoginService {
  private readonly loginForm: FormGroup;

  constructor(private readonly fb: FormBuilder, private readonly http: HttpService) {
    this.loginForm = this.fb.group({
      username: [
        '',
        [Validators.required, Validators.maxLength(50)]
      ],
      password: [
        '',
        [Validators.required, Validators.maxLength(50)]
      ],
    });
  }

  get form(): FormGroup {
    return this.loginForm;
  }

  login(): Observable<LoginResponse> {
    const formData = new FormData();
    formData.append('username', this.loginForm.value.username);
    formData.append('password', this.loginForm.value.password);
    return this.http.post<LoginResponse>(AppSetting.loginUrl, formData);
  }
}
