
export interface ReadingRecord {
  treeId: string;
  member: string;
  wordCount: number;
  bookTitle: string;
  review?: string;
  underTree?: boolean; // 装在树下的小礼盒里，不挂在树上
}

export interface TreeGroup {
  id: string;
  records: ReadingRecord[];
}

export interface ColorPalette {
  poinsettaRed: string;
  rusticWood: string;
  darkTruffle: string;
  mistletoeShadow: string;
  darkChocolate: string;
  bow: string;
  warmWood: string;
  candle: string;
  leaf: string;
  juniper: string;
  cookies: string;
  berryKiss: string;
  candleGlow: string;
  bookText: string;
  ink: string;
  winterGarden: string;
}
