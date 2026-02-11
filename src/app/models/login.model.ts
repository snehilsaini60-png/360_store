export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginUser {
  id: number;
  business_name: string;
  contact_email: string;
  username: string;
  logo_url: string;
  is_active: boolean;
  expires_at: string | null;
  business_description: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export interface StoreConfig {
  store_name: string;
  logo_url: string;
  theme_color: string;
  splash_duration: number;
}

export interface LoginResponseData {
  role: string;
  user: LoginUser;
  store_config: StoreConfig;
  token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: LoginResponseData;
}
