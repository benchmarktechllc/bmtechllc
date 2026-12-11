CREATE TYPE "public"."call_outcome" AS ENUM('booked', 'callback', 'escalated', 'info_only', 'abandoned', 'failed');--> statement-breakpoint
CREATE TABLE "calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"twilio_call_sid" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"caller_number" text,
	"outcome" "call_outcome",
	"transcript_consent" boolean DEFAULT true NOT NULL,
	CONSTRAINT "calls_twilio_call_sid_unique" UNIQUE("twilio_call_sid")
);
