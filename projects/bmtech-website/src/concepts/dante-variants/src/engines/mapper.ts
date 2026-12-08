import type { RoiPreset } from "../content/types";

export type StepState = "automated" | "person";
export interface MapperStep { label: string; state: StepState }
export interface MapperPattern {
  id: string;
  name: string;
  body: string;
  steps: MapperStep[];
  /** Example ROI starting point, not a measurement. */
  roiPreset: RoiPreset;
}

const a = (label: string): MapperStep => ({ label, state: "automated" });
const p = (label: string): MapperStep => ({ label, state: "person" });

export const mapperPatterns: MapperPattern[] = [
  {
    id: "intake", name: "New enquiries",
    body: "Requests come in from forms, inboxes, and call notes. They need logging, checking, and sending to the right person.",
    steps: [a("Collect each new enquiry"), a("Pull out the details and create the record"), a("Route it using your rules"), p("Send unclear cases to a person")],
    roiPreset: { people: 3, hours: 6, share: 55 },
  },
  {
    id: "documents", name: "Invoices and documents",
    body: "Invoices, orders, delivery notes, or claim files need reading, matching, and posting into the right system.",
    steps: [a("Sort the incoming document"), a("Read the line items and totals"), a("Match it to the order or policy"), p("Queue mismatches for a person")],
    roiPreset: { people: 2, hours: 9, share: 60 },
  },
  {
    id: "reporting", name: "Weekly or monthly reports",
    body: "Someone rebuilds the same report from several systems, and half the method lives in that person's head.",
    steps: [a("Pull figures from each system"), a("Apply the same definitions each time"), a("Build and file the report"), p("Leave the commentary to a person")],
    roiPreset: { people: 2, hours: 5, share: 65 },
  },
  {
    id: "scheduling", name: "Scheduling",
    body: "Appointments or field jobs are spread across calendars, spreadsheets, and whatever the team uses on the road.",
    steps: [a("Collect requests and check availability"), a("Offer times and chase replies"), a("Update each system after a change"), p("Send clashes to the coordinator")],
    roiPreset: { people: 3, hours: 8, share: 45 },
  },
  {
    id: "triage", name: "Support inboxes",
    body: "Most answers already exist in your own documents, but someone still has to read, sort, and answer every ticket.",
    steps: [a("Read and sort the queue"), a("Draft a reply from your documents"), a("Attach the sources"), p("Have a person approve the reply")],
    roiPreset: { people: 4, hours: 7, share: 50 },
  },
  {
    id: "onboarding", name: "Onboarding and follow-up",
    body: "New clients, staff, or suppliers move through a checklist while someone keeps asking for the same missing document.",
    steps: [a("Open the checklist and send requests"), a("Check returned items"), a("Send reminders for anything missing"), p("Leave sign-off with a person")],
    roiPreset: { people: 2, hours: 6, share: 55 },
  },
];

export const mapperById = (id: string): MapperPattern | undefined => mapperPatterns.find((m) => m.id === id);
