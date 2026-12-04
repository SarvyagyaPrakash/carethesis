import { INPUT_LIMITS, type LangCode } from "../../../shared/constants";
import type { AskRequest, HistoryItem, PassageRef } from "../../../shared/types";
import type { FileRecord, MessageRecord, PassageRecord } from "../../storage/db";
import { cosineSim } from "../report/retrieval";

export interface BuiltAskPayload {
  request: AskRequest;
  tech: {
    hasFile: boolean;
    passageCount: number;
    passageIds: string[];
    historyLength: number;
  };
}

export function buildAskPayload(params: {
  question: string;
  lang: LangCode;
  files: FileRecord[];
  passages: PassageRecord[];
  messages: MessageRecord[];
  questionVector?: number[];
}): BuiltAskPayload {
  const { question, lang, files, passages, messages, questionVector } = params;
  const hasFile = passages.length > 0;

  let selected: PassageRecord[] = [];
  if (hasFile) {
    const totalAllChars = passages.reduce(
      (sum, p) => sum + Math.min(p.text.length, INPUT_LIMITS.passageMaxChars),
      0,
    );

    if (
      passages.length <= INPUT_LIMITS.passagesMax &&
      totalAllChars <= INPUT_LIMITS.totalPassageChars
    ) {
      selected = passages;
    } else {
      const pickedIds = new Set<string>();
      const firstPerFile: PassageRecord[] = [];
      let runningChars = 0;

      // Always include the first passage of every attached file so multi-file context is preserved.
      for (const f of files) {
        if (firstPerFile.length >= INPUT_LIMITS.passagesMax) break;
        const first = passages.find((p) => p.fileId === f.id);
        if (!first || pickedIds.has(first.id)) continue;
        const len = Math.min(first.text.length, INPUT_LIMITS.passageMaxChars);
        if (runningChars + len > INPUT_LIMITS.totalPassageChars) continue;
        pickedIds.add(first.id);
        firstPerFile.push(first);
        runningChars += len;
      }

      const candidates = passages.filter((p) => !pickedIds.has(p.id));
      const ranked =
        questionVector && questionVector.length > 0
          ? [...candidates].sort((a, b) => {
              const sa = a.vec && a.vec.length > 0 ? cosineSim(questionVector, a.vec) : 0;
              const sb = b.vec && b.vec.length > 0 ? cosineSim(questionVector, b.vec) : 0;
              return sb - sa;
            })
          : candidates;

      selected = [...firstPerFile];
      for (const p of ranked) {
        if (selected.length >= INPUT_LIMITS.passagesMax) break;
        const len = Math.min(p.text.length, INPUT_LIMITS.passageMaxChars);
        if (runningChars + len > INPUT_LIMITS.totalPassageChars) continue;
        selected.push(p);
        runningChars += len;
      }
    }
  }

  // Never send bounding boxes or vectors to the server.
  const passageRefs: PassageRef[] | undefined = hasFile
    ? selected.map((p) => ({
        id: p.passageId,
        text: p.text.slice(0, INPUT_LIMITS.passageMaxChars),
        page: p.page,
        fileLabel: p.fileLabel,
      }))
    : undefined;

  const history: HistoryItem[] = messages
    .slice(-INPUT_LIMITS.historyMaxItems)
    .map((m) => ({
      role: m.role,
      text: m.text.slice(0, INPUT_LIMITS.historyItemMaxChars),
    }));

  const request: AskRequest = {
    question,
    lang,
    hasFile,
    ...(passageRefs ? { passages: passageRefs } : {}),
    ...(history.length > 0 ? { history } : {}),
  };

  return {
    request,
    tech: {
      hasFile,
      passageCount: passageRefs?.length ?? 0,
      passageIds: (passageRefs ?? []).map((p) => p.id),
      historyLength: history.length,
    },
  };
}
