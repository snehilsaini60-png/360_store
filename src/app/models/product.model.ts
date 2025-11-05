export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  image: string;
  images: string[];
  description: string;
  content: string;
}

export interface Category {
  id: string;
  name: string;
  products: Product[];
}
