export interface ProductDetail {
  productCode: string;
  sku: string | null;
  description: string;
  content: string;
  images: string[];
  name?: string;
  price?: string;
  stockStatus?: string;
}
