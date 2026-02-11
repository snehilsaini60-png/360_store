import { Injectable, inject } from '@angular/core';
import { HttpService } from './http.service';
import { Observable } from 'rxjs';
import { GarmentResponse } from '../models/garment.model';
import { AppSetting } from '../config/app-setting';

@Injectable({ providedIn: 'root' })
export class GarmentService {
  private readonly httpService = inject(HttpService);

  getGarmentByType(type: string): Observable<GarmentResponse> {
    return this.httpService.get<GarmentResponse>(AppSetting.garmentTypeUrl(type));
  }
}
