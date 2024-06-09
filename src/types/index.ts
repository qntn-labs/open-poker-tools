export interface PlayingLevel {
  sb: number;
  bb: number;
  ante: number;
  isBreak: false;
}

export interface BreakLevel {
  isBreak: true;
}

export type Level = (BreakLevel | PlayingLevel) & {
  position?: number;
  duration: number;
};

export type Structure = {
  id: number;
  name: string;
  levels: Array<Level>;
};

export type LocationFormValues = {
  name: string;
  address: string;
  city?: string;
  zip?: string;
};

export type Location = {
  id: number;
  name: string;
  address: string;
  city: string | null;
  zip: string | null;
};
