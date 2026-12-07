import type { Industry } from "../../core/content/schema";

export const industries: Industry[] = [
  {
    id: "healthcare",
    name: "Healthcare",
    summary: "Care organisations balancing patient needs with heavy administration.",
    painPoints: ["Scheduling complexity", "Repetitive documentation", "Strict privacy duties"],
  },
  {
    id: "manufacturing",
    name: "Manufacturing",
    summary: "Producers coordinating suppliers, plants and orders.",
    painPoints: ["Supplier paperwork", "Shift planning", "Slow exception handling"],
  },
  {
    id: "professional-services",
    name: "Professional Services",
    summary: "Advisory firms where expert time is the scarce resource.",
    painPoints: ["Proposal effort", "Manual reporting", "Uneven enquiry follow-up"],
  },
  {
    id: "retail",
    name: "Retail",
    summary: "Sellers handling high volumes of customer and order questions.",
    painPoints: ["Support volume peaks", "Order queries", "Seasonal hiring"],
  },
  {
    id: "logistics",
    name: "Logistics",
    summary: "Carriers and warehouses running on tight timing.",
    painPoints: ["Route and shift changes", "Invoice matching", "Status updates"],
  },
  {
    id: "financial-services",
    name: "Financial Services",
    summary: "Regulated firms that need control and traceability in every step.",
    painPoints: ["Reconciliation effort", "Access governance", "Audit preparation"],
  },
];
