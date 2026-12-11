import twilio from "twilio";

export function connectTwiml(opts: { base: string; greeting: string }): string {
  const response = new twilio.twiml.VoiceResponse();
  const connect = response.connect({ action: `${opts.base}/connect-action` });
  connect.conversationRelay({
    url: `${opts.base.replace(/^https:\/\//, "wss://")}/relay`,
    welcomeGreeting: opts.greeting,
    // The greeting carries the AI and transcription disclosure: always heard in full.
    welcomeGreetingInterruptible: "none",
  });
  return response.toString();
}

export function hangupTwiml(): string {
  const response = new twilio.twiml.VoiceResponse();
  response.hangup();
  return response.toString();
}
