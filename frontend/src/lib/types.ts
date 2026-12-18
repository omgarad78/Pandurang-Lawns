export type Localized = { en: string; mr: string };

export type Variant = { url: string; width: number; height: number };

export type Media = {
  id: number;
  title: Localized;
  alt: Localized;
  description: Localized;
  width: number;
  height: number;
  focal_x: number;
  focal_y: number;
  category_slug: string | null;
  variants: Record<string, Variant>;
};

export type Section = {
  id: number;
  key: string;
  heading: Localized;
  body: Localized;
  cta_label: Localized;
  cta_href: string;
  secondary_cta_label: Localized;
  secondary_cta_href: string;
  is_enabled: boolean;
  display_order: number;
};

export type Block = {
  key: string;
  group: string;
  title: Localized;
  body: Localized;
  display_order: number;
};

export type Service = {
  id: number;
  slug: string;
  name: Localized;
  summary: Localized;
  description: Localized;
  is_published: boolean;
  display_order: number;
};

export type Amenity = {
  id: number;
  name: Localized;
  description: Localized;
  is_published: boolean;
  display_order: number;
};

export type VenueDetail = {
  id: number;
  label: Localized;
  value: Localized;
  is_published: boolean;
  display_order: number;
};

export type Testimonial = {
  id: number;
  author_name: string;
  event_label: Localized;
  quote: Localized;
  is_published: boolean;
  display_order: number;
};

export type Settings = {
  site_name: string;
  tagline: Localized;
  phone: string;
  whatsapp: string;
  email: string;
  address: Localized;
  hours: Localized;
  maps_url: string;
  maps_embed_url: string;
  social: { facebook: string; instagram: string; youtube: string };
  seo_title: Localized;
  seo_description: Localized;
  ga_measurement_id: string;
  public_base_url: string;
};

export type Bootstrap = {
  settings: Settings;
  sections: Section[];
  blocks: Record<string, Block>;
  services: Service[];
  amenities: Amenity[];
  venue_details: VenueDetail[];
  testimonials: Testimonial[];
  images: {
    hero: Media[];
    featured: Media[];
    venue: Media[];
    about: Media[];
    logo: Media | null;
  };
};

export type GalleryCategory = {
  id: number;
  slug: string;
  name: Localized;
  description: Localized;
  count?: number;
};

export type GalleryPayload = {
  items: Media[];
  total: number;
  page: number;
  page_size: number;
  categories: GalleryCategory[];
};

export type ServicePayload = {
  service: Service;
  images: Media[];
};

export type AdminUser = {
  email: string;
  name: string;
  must_change_password: boolean;
};

export type PlacementOption = {
  key: string;
  label: string;
};

export type CategoryAdmin = {
  id: number;
  slug: string;
  name: Localized;
  description: Localized;
  is_active: boolean;
  display_order: number;
};

export type AdminMedia = Media & {
  original_filename: string;
  mime_type: string;
  file_size: number;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  category_id: number | null;
  placements: string[];
  service_ids: number[];
  warnings: string[];
  native_width: number;
  native_height: number;
};

export type MediaListPayload = {
  items: AdminMedia[];
  total: number;
  page: number;
  page_size: number;
  placements: PlacementOption[];
  categories: CategoryAdmin[];
  services: Service[];
};

export type EnquiryStatus = "new" | "contacted" | "converted" | "closed";

export type Enquiry = {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  event_type: string;
  event_date: string | null;
  guest_count: number | null;
  message: string;
  status: EnquiryStatus;
  admin_notes: string;
  created_at: string;
};

export type EnquiryListPayload = {
  items: Enquiry[];
  total: number;
  page: number;
  page_size: number;
};

export type ReadinessCheck = {
  key: string;
  label: string;
  ok: boolean;
};

export type AdminStats = {
  enquiries_total: number;
  enquiries_new: number;
  images_total: number;
  images_published: number;
  images_hidden: number;
  sections_total: number;
  sections_enabled: number;
  checks: ReadinessCheck[];
  recent_enquiries: Enquiry[];
  must_change_password: boolean;
};
