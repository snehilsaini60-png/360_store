export interface ProductCategory {
  id: number;
  id_name: string;
  name: string;
}

export interface ProductCategoriesResponse {
  success: boolean;
  data: {
    categories: ProductCategory[];
  };
}
