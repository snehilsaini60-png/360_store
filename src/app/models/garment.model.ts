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
  is_customization_allowed?: number;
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

export interface ButtonOption {
  id: number;
  name: string;
  color: string | null;
  image: string;
  thread_options: any;
  button_flags: { [key: string]: boolean };
}

export interface ThreadOption {
  id: number;
  name: string;
  color: string | null;
  image: string;
  thread_options: any;
  thread_flags: { [key: string]: boolean };
}

export interface ColorContrast {
  contrast: Contrast[];
  buttons: ButtonOption[];
  thread: ThreadOption[];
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
