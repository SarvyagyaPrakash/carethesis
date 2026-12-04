import type { LangCode } from "../../../shared/constants";
import type { LocalPassage } from "./chunking";

export interface ReportPageImage {
  page: number;
  imageUrl: string;
  width: number;
  height: number;
  text: string;
  confidence: number;
  wasDeskewed: boolean;
}

export interface ReportSession {
  fileName: string;
  docLang: LangCode;
  pages: ReportPageImage[];
  passages: LocalPassage[];
  vectors: number[][];
  meanConfidence: number;
}
