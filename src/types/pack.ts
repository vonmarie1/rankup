export interface ResumeEntry {
  title: string;
  what: string;
  date: string;
  bullets: string[];
}

/** The finished resume, without contact details. This app adds those when you open the PDF page. */
export interface ResumeDoc {
  name: string;
  title: string;
  summary: string;
  skills: Array<{ label: string; text: string }>;
  sections: Array<{ title: string; entries: ResumeEntry[] }>;
  education: { degree: string; school: string; award: string };
}

/** ready = built from approved lines. check = read it before you send it. todo = you have to do it yourself. */
export type AnswerKind = 'ready' | 'check' | 'todo';

export interface PackAnswer {
  ask: string;
  answer: string;
  kind: AnswerKind;
  /** True when this answer is already part of the message. */
  inMessage?: boolean;
  byAi?: boolean;
  /** Something only you should know, such as a tool you haven't used. Never part of the message. */
  note?: string;
}

export interface ApplicationPack {
  targetId: number;
  resume: ResumeDoc;
  fileName: string;
  subject: string;
  message: string;
  answers: PackAnswer[];
  missing: string[];
}
