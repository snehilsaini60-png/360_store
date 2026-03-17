export interface ProductFull {
  id: number;
  id_name: string;
  name: string;
  description: string;
  thumbnailUrl: string;
  imageUrls: string[];
  price: string;
  sku: string | null;
  stock_quantity: number;
  stock_status: string;
  specifications: {
    key: (string | null)[];
    value: (string | null)[];
  } | null;
  category_name: string;
  subcategory_name: string;
  company_name: string;
  is_global: boolean;
  is_liked: boolean;
}

export interface SubcategoryWithProducts {
  id: number;
  name: string;
  products: ProductFull[];
}

export interface CategoryWithSubcategories {
  id: number;
  id_name: string;
  name: string;
  subcategories: SubcategoryWithProducts[];
}

export interface CategoriesWithProductsResponse {
  success: boolean;
  data: {
    categories: CategoryWithSubcategories[];
  };
}

export interface ProductResponse {
  success: boolean;
  data: {
    product: ProductFull;
  };
}
