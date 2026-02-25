import { environment } from '../../environments/environment';

export class AppSetting {
  public static apiBaseUrl = environment.apiBaseUrl;
  public static loginUrl = AppSetting.apiBaseUrl + 'api/v1/business/login';
  public static productCategoriesUrl = AppSetting.apiBaseUrl + 'api/v1/products/categories';
  public static productCategoriesWithProductsUrl = AppSetting.apiBaseUrl + 'api/v1/products/categories-with-products';
  public static productSubcategoriesUrl = (categoryIdName: string) =>
    `${AppSetting.apiBaseUrl}api/v1/products/subcategories/${categoryIdName}`;
  public static productUrl = (product: string) =>
    `${AppSetting.apiBaseUrl}api/v1/products/${product}`;
  public static garmentTypeUrl = (type: string) =>
    `${AppSetting.apiBaseUrl}api/v1/garment-types/${type}`;
  public static likeProductUrl = AppSetting.apiBaseUrl + 'api/v1/products/like';
}
