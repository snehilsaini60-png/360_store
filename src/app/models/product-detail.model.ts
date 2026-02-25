export interface ProductDetail {
  id: number | null;
  productCode: string;
  sku: string | null;
  description: string;
  content: string;
  images: string[];
  name?: string;
  price?: string;
  stockStatus?: string;
  is_liked: Boolean;
}
