export interface GarmentType {
  id: number;
  name: string;
  key: string;
  mesh_path: string;
}

export interface Preview {
  mesh_index: number;
  base_key: string;
  default_camera: string;
}

export interface Fabric {
  id: number;
  name: string;
  color_code: string | null;
  pattern_image: string | null;
  thumbnail: string | null;
  tiling: number;
  allowed_flags?: { [key: string]: boolean };
}

export interface Fabrics {
  solids: Fabric[];
  patterns: Fabric[];
}

export interface Style {
  id: number;
  name: string;
  is_default: boolean;
  key: string;
  slot_key: string;
  mesh_url: string;
  thumbnail: string;
  camera_angle: string;
  status: string;
  constraints: any;
  style_flags?: { [key: string]: boolean };
}

export interface Styles {
  [key: string]: Style[];
}

export interface ContrastOption {
  id: number;
  name: string;
  color_code: string;
  image: string;
}

export interface Contrast {
  id: number;
  name: string;
  key: string;
  options: ContrastOption[];
}

export interface ColorContrast {
  contrast: Contrast[];
  buttons: any[];
  monogram: any[];
}

export interface Measurements {
  unit: string;
  fields: any[];
}

export interface GarmentData {
  garment_type: GarmentType;
  preview: Preview;
  fabrics: Fabrics;
  styles: Styles;
  color_contrast: ColorContrast;
  monogram_options: any[];
  measurements: Measurements;
}

export interface GarmentResponse {
  version: number;
  data: GarmentData[];
}
