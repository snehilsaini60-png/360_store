export interface ProductSubcategory {
  id: number;
  id_name: string;
  name: string;
  category_id: number;
  cat_id_name: string;
  category_name: string;
}

export interface ProductSubcategoriesResponse {
  success: boolean;
  data: {
    subcategories: ProductSubcategory[];
  };
}
