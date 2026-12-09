import { firm, type FirmConfig } from "./firm.config";

/** Fixed by SPEC.md. Spoken by Twilio as `welcomeGreeting`, never by the model. */
export const GREETING_TEMPLATE =
  "Thanks for calling {firmName}. I'm the firm's AI assistant, and this call is transcribed so our team can follow up. How can I help?";

export function greeting(config: Pick<FirmConfig, "firmName"> = firm): string {
  return GREETING_TEMPLATE.replace("{firmName}", config.firmName);
}
