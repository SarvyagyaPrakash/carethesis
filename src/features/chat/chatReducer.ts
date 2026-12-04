import type { LangCode } from "../../../shared/constants";
import type { AskResponse } from "../../../shared/types";

export type ChatMessage =
  | {
      id: string;
      role: "user";
      text: string;
      lang: LangCode;
    }
  | {
      id: string;
      role: "assistant";
      lang: LangCode;
      response: AskResponse;
    }
  | {
      id: string;
      role: "error";
      message: string;
      code: string;
      retryAfterSec?: number;
      retryQuestion?: string;
    };

export interface ChatState {
  messages: ChatMessage[];
  loading: boolean;
}

export type ChatAction =
  | { type: "SEND_START"; id: string; text: string; lang: LangCode }
  | { type: "SEND_SUCCESS"; id: string; lang: LangCode; response: AskResponse }
  | {
      type: "SEND_ERROR";
      id: string;
      message: string;
      code: string;
      retryAfterSec?: number;
      retryQuestion?: string;
    }
  | { type: "CLEAR" };

export const initialChatState: ChatState = {
  messages: [],
  loading: false,
};

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "SEND_START":
      return {
        loading: true,
        messages: [
          ...state.messages,
          { id: action.id, role: "user", text: action.text, lang: action.lang },
        ],
      };
    case "SEND_SUCCESS":
      return {
        loading: false,
        messages: [
          ...state.messages,
          { id: action.id, role: "assistant", lang: action.lang, response: action.response },
        ],
      };
    case "SEND_ERROR":
      return {
        loading: false,
        messages: [
          ...state.messages,
          {
            id: action.id,
            role: "error",
            message: action.message,
            code: action.code,
            retryAfterSec: action.retryAfterSec,
            retryQuestion: action.retryQuestion,
          },
        ],
      };
    case "CLEAR":
      return initialChatState;
  }
}
