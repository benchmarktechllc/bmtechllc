CREATE TYPE "public"."summary_source" AS ENUM('conversation', 'stored_turns', 'records');--> statement-breakpoint
CREATE TYPE "public"."summary_status" AS ENUM('pending', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "public"."summary_urgency" AS ENUM('low', 'medium', 'high', 'emergency');--> statement-breakpoint
CREATE TABLE "call_summaries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_id" uuid NOT NULL,
	"status" "summary_status" DEFAULT 'pending' NOT NULL,
	"source" "summary_source" NOT NULL,
	"partial" boolean DEFAULT false NOT NULL,
	"need" text,
	"urgency" "summary_urgency",
	"key_facts" jsonb,
	"next_step" text,
	"disagreements" jsonb,
	"model" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "call_summaries_call_id_unique" UNIQUE("call_id")
);
--> statement-breakpoint
ALTER TABLE "call_summaries" ADD CONSTRAINT "call_summaries_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE cascade ON UPDATE no action;