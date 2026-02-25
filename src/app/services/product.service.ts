import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpService } from './http.service';
import { AppSetting } from '../config/app-setting';
import { ProductCategoriesResponse } from '../models/product-category.model';
import { ProductSubcategoriesResponse } from '../models/product-subcategory.model';
import { CategoriesWithProductsResponse, ProductResponse } from '../models/product-full.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private readonly http: HttpService) {}

  getCategories(): Observable<ProductCategoriesResponse> {
    return this.http.get<ProductCategoriesResponse>(AppSetting.productCategoriesUrl);
  }

  getSubcategories(categoryIdName: string): Observable<ProductSubcategoriesResponse> {
    return this.http.get<ProductSubcategoriesResponse>(AppSetting.productSubcategoriesUrl(categoryIdName));
  }

  getCategoriesWithProducts(): Observable<CategoriesWithProductsResponse> {
    return this.http.get<CategoriesWithProductsResponse>(AppSetting.productCategoriesWithProductsUrl);
  }

  getProduct(product: string): Observable<ProductResponse> {
    return this.http.get<ProductResponse>(AppSetting.productUrl(product));
  }

  likeProduct(productId: string): Observable<any> {
    return this.http.post<any>(AppSetting.likeProductUrl, { product_id: productId });
  }
}
