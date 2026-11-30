export interface WheelProduct {
  id: string;
  name: string;
  what: string;
  offer: string;
  ideal: string[];
  benefits: string[];
  opp: string;
  tech?: string[];
  help: string;
  /** A product id, or a link to a whole category. */
  related?: (string | { segment: string; label: string })[];
  promo?: string;
  reseller?: boolean;
  verify?: boolean;
  ask?: string[] | string;
  say?: string;
  label?: string[];
}

export interface WheelCategory {
  id: string;
  name: string;
  tagline: string;
  /** 1 or 2 lines of text on the wheel slice */
  wheel: string[];
  icon: string;
  /** theme colour slot, e.g. "--c0" */
  color: string;
  products: WheelProduct[];
}

export interface WheelNeed {
  label: string;
  ids: string[];
}

export interface WheelContact {
  phoneLocal: string;
  phoneIntl: string;
  email: string;
  ticket: string;
  site: string;
  crm: {
    first: string;
    name: string;
    role: string;
    initials: string;
    office: string;
    mobile: string;
    email: string;
    /** where emails really go while testing; empty = the address above */
    sendTo?: string;
    web: string;
    webLabel: string;
  };
}

export interface WheelData {
  categories: WheelCategory[];
  needs: WheelNeed[];
  contact: WheelContact | null;
  lastUpdated: { at: string; by: string | null } | null;
  /** canEdit = may edit anything; categories = ids of the categories this person may edit */
  permissions: { canEdit: boolean; categories: string[]; settings: boolean };
}
