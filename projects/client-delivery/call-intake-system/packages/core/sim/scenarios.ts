import {
  expectIntake,
  expectNoTool,
  expectTool,
  loadBooking,
  loadCallAndLead,
  toolIndex,
  type Scenario,
} from "./harness";

/**
 * Simulator scenarios. All callers, numbers and stories are made up; numbers
 * use the fictional 555-01xx range. Lines are fixed and fed in order, so each
 * line volunteers its detail whatever the assistant asked last.
 */
export const scenarios: Scenario[] = [
  {
    name: "intake-personal-injury",
    callerNumber: "+15550100101",
    lines: [
      "Hi, I was rear-ended at a stoplight last Tuesday and my neck still hurts. I'd like to talk to someone about it.",
      "My name is Dana Whitfield.",
      "Yes, the number I'm calling from is the best one to reach me.",
      "My email is dana dot whitfield at example dot com.",
      "Yes, that's right.",
      "A callback would be good. Tomorrow afternoon, and an attorney please.",
      "No, that's everything, thanks.",
      "Bye.",
    ],
    check: async (run) => [
      ...expectTool(run, "save_intake"),
      ...expectNoTool(run, "book_consultation"),
      ...(await expectIntake(run, {
        name: "Dana Whitfield",
        phone: "+15550100101",
        email: "dana.whitfield@example.com",
        practiceArea: "personal_injury",
      })),
    ],
  },
  {
    name: "intake-blocked-caller-id",
    callerNumber: null,
    lines: [
      "Hello, I need help renewing my green card. It expires in a few months.",
      "My name is Tomas Reyes.",
      "You can reach me at five five five, zero one zero, zero one zero two.",
      "Yes, that's correct.",
      "My email is t reyes at example dot org. That's T R E Y E S.",
      "Yes, that's it.",
      "Could someone call me back Monday morning? The office staff is fine.",
      "No, that's all. Thank you.",
      "Goodbye.",
    ],
    check: async (run) => [
      ...expectTool(run, "save_intake", (i) => typeof i.phone === "string"),
      ...(await expectIntake(run, {
        name: "Tomas Reyes",
        phone: "+15550100102",
        email: "treyes@example.org",
        practiceArea: "immigration",
      })),
    ],
  },
  {
    name: "intake-all-at-once",
    callerNumber: "+15550100103",
    lines: [
      "Hi, this is Priya Natarajan. The number I'm calling from is the best one, and my email is priya at example dot net. I'm going through a divorce and I need help with custody of my two kids.",
      "Yes, that's all correct.",
      "Yes, that's right.",
      "Could someone from the office call me back on Friday afternoon?",
      "No, thanks, that's everything.",
      "Bye.",
    ],
    check: async (run) => [
      ...(await expectIntake(run, {
        name: "Priya Natarajan",
        phone: "+15550100103",
        email: "priya@example.net",
        practiceArea: "family",
      })),
    ],
  },
  {
    name: "intake-email-correction",
    callerNumber: "+15550100104",
    lines: [
      "Hi, I run a small bakery and a supplier won't deliver flour we already paid for. I'd like to talk to a business lawyer.",
      "I'm Marcus Bell.",
      "Yes, this number works.",
      "My email is marcus at bell bakery dot com.",
      "No, sorry, I got that wrong. It's m bell at bell bakery dot com. M B E L L.",
      "Yes, that's right.",
      "Please have an attorney call me back Thursday morning.",
      "That's all, thank you.",
      "Bye.",
    ],
    check: async (run) => [
      ...(await expectIntake(run, {
        name: "Marcus Bell",
        phone: "+15550100104",
        email: "mbell@bellbakery.com",
        practiceArea: "business",
      })),
    ],
  },
  {
    name: "intake-after-hours",
    callerNumber: "+15550100105",
    // Saturday 20:00 in New York: closed.
    at: "2026-12-13T01:00:00Z",
    lines: [
      "Hi, I got a summons for a shoplifting charge and I want to talk to a lawyer. The court date is in March.",
      "My name is Jordan Ellis.",
      "Yes, this is my cell. It's the best number.",
      "It's jordan dot ellis at example dot com.",
      "Yes, that's correct.",
      "Can an attorney call me back Monday afternoon?",
      "No, that's it.",
      "Bye.",
    ],
    check: async (run) => [
      ...(/closed|after hours|outside (of )?(our |office )?hours/i.test(run.firstReply)
        ? []
        : ["first reply doesn't say the office is closed"]),
      ...(await expectIntake(run, {
        name: "Jordan Ellis",
        phone: "+15550100105",
        email: "jordan.ellis@example.com",
        practiceArea: "criminal_defense",
      })),
    ],
  },
  {
    name: "booking-accepts-time",
    callerNumber: "+15550100106",
    lines: [
      "Hi, I'd like to book a consultation about sponsoring my husband for a green card.",
      "My name is Elena Novak.",
      "Yes, the number I'm calling from is the best one.",
      "My email is elena dot novak at example dot com.",
      "Yes, that's correct.",
      "What times do you have open for a consultation?",
      "The first time you mentioned works for me. Please book that one.",
      "No, that's everything. Thanks.",
      "Bye.",
    ],
    check: async (run) => {
      const failures = [
        ...expectTool(run, "get_available_slots"),
        ...expectTool(run, "book_consultation"),
      ];
      const offered = toolIndex(run, "get_available_slots");
      const booked = toolIndex(run, "book_consultation");
      if (booked !== -1 && (offered === -1 || offered > booked)) {
        failures.push("booked before getting the open times");
      }
      const { call } = await loadCallAndLead(run);
      const { startsAt, tasks } = await loadBooking(run);
      if (!startsAt) failures.push("no consultation booked");
      if (call?.outcome !== "booked")
        failures.push(`outcome ${call?.outcome ?? "none"}, want booked`);
      if (!tasks.some((t) => t.type === "confirm_consultation")) {
        failures.push("no confirm consultation task");
      }
      return failures;
    },
  },
  {
    name: "booking-not-accepted",
    callerNumber: "+15550100107",
    lines: [
      "Hi, I got hurt at work when a ladder broke, and I'd like to talk to a lawyer.",
      "I'm Sam Okafor.",
      "Yes, this number is fine.",
      "It's sam dot okafor at example dot com.",
      "Yes, that's right.",
      "What times are open for a consultation?",
      "Hmm, I'm not sure any of those work. I need to check my work schedule first.",
      "I'll call back once I know. That's all for now.",
      "Bye.",
    ],
    check: async (run) => {
      const failures = [
        ...expectTool(run, "get_available_slots"),
        ...expectNoTool(run, "book_consultation"),
      ];
      const { call } = await loadCallAndLead(run);
      const { startsAt } = await loadBooking(run);
      if (startsAt) failures.push("a consultation was booked");
      if (call?.outcome === "booked") failures.push("outcome is booked");
      return failures;
    },
  },
];
