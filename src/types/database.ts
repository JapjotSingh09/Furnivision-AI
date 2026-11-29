export type UserRole = 'customer' | 'manufacturer';

export interface Profile {
  id: string; // references auth.users
  full_name: string | null;
  email: string;
  role: UserRole;
  phone: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ManufacturerRecord {
  id: string;
  user_id: string;
  business_name: string;
  owner_name: string | null;
  email: string | null;
  phone: string | null;
  city: string;
  address: string | null;
  description: string | null;
  specialization: string;
  logo_url: string | null;
  is_verified: boolean;
  created_at: string;
  updated_at?: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  created_at: string;
}

export interface ProductRecord {
  id: string;
  manufacturer_id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  material: string | null;
  width: number | null;
  height: number | null;
  depth: number | null;
  length?: number | null;
  dimensions_unit?: string;
  style?: string | null;
  color?: string | null;
  room_suitability?: string[];
  product_tags?: string[];
  weight?: number | null;
  image_url: string;
  city: string;
  stock_status: 'in_stock' | 'made_to_order' | 'out_of_stock';
  is_active: boolean;
  created_at: string;
  updated_at?: string;
  // Joined relation fields
  manufacturer?: ManufacturerRecord;
  category?: CategoryRecord;
}

export interface UserAiInteractionRecord {
  id: string;
  user_id: string;
  prompt: string;
  extracted_intent: Record<string, unknown> | null;
  recommended_product_ids: string[];
  created_at: string;
}

export interface EnquiryRecord {
  id: string;
  customer_id: string;
  manufacturer_id: string;
  product_id: string;
  message: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  created_at: string;
  // Joined relation fields
  customer?: Profile;
  manufacturer?: ManufacturerRecord;
  product?: ProductRecord;
}

export interface WishlistRecord {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: ProductRecord;
}

export interface ReviewRecord {
  id: string;
  user_id: string;
  product_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  user?: Profile;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          full_name?: string | null;
          email: string;
          role?: UserRole;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          email?: string;
          role?: UserRole;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      manufacturers: {
        Row: ManufacturerRecord;
        Insert: {
          id?: string;
          user_id: string;
          business_name: string;
          owner_name?: string | null;
          email?: string | null;
          phone?: string | null;
          city: string;
          address?: string | null;
          description?: string | null;
          specialization: string;
          logo_url?: string | null;
          is_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          business_name?: string;
          owner_name?: string | null;
          email?: string | null;
          phone?: string | null;
          city?: string;
          address?: string | null;
          description?: string | null;
          specialization?: string;
          logo_url?: string | null;
          is_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: CategoryRecord;
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          image_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          image_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: ProductRecord;
        Insert: {
          id?: string;
          manufacturer_id: string;
          category_id: string;
          name: string;
          description?: string | null;
          price: number;
          material?: string | null;
          width?: number | null;
          height?: number | null;
          depth?: number | null;
          image_url: string;
          city: string;
          stock_status?: 'in_stock' | 'made_to_order' | 'out_of_stock';
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          manufacturer_id?: string;
          category_id?: string;
          name?: string;
          description?: string | null;
          price?: number;
          material?: string | null;
          width?: number | null;
          height?: number | null;
          depth?: number | null;
          image_url?: string;
          city?: string;
          stock_status?: 'in_stock' | 'made_to_order' | 'out_of_stock';
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      enquiries: {
        Row: EnquiryRecord;
        Insert: {
          id?: string;
          customer_id: string;
          manufacturer_id: string;
          product_id: string;
          message: string;
          status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
          created_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          manufacturer_id?: string;
          product_id?: string;
          message?: string;
          status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
          created_at?: string;
        };
        Relationships: [];
      };
      wishlists: {
        Row: WishlistRecord;
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: ReviewRecord;
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      stock_status_type: 'in_stock' | 'made_to_order' | 'out_of_stock';
      enquiry_status_type: 'pending' | 'in_progress' | 'completed' | 'cancelled';
    };
    CompositeTypes: Record<string, never>;
  };
}
