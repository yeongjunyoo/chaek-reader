import { translate, translateMessage } from "../desktop/i18n.mjs";

export const t = (key: string, values: readonly unknown[] = []) =>
  translate(key, values);
export const tm = (message: string) => translateMessage(message);
