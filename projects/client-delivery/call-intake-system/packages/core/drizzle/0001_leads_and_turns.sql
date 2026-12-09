CREATE TYPE "public"."lead_status" AS ENUM('new', 'contacted', 'closed');--> statement-breakpoint
CREATE TYPE "public"."practice_area" AS ENUM('immigration', 'personal_injury', 'family', 'criminal_defense', 'business', 'other');--> statement-breakpoint
CREATE TYPE "public"."turn_speaker" AS ENUM('caller', 'assistant');--> statement-breakpoint
CREATE TABLE "call_turns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"speaker" "turn_speaker" NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_turns_call_seq_unique" UNIQUE("call_id","seq")
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"status" "lead_status" DEFAULT 'new' NOT NULL,
	"first_call_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "lead_id" uuid;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "practice_area" "practice_area";--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "matter_description" text;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "stated_name" text;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "stated_phone" text;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "stated_email" text;--> statement-breakpoint
ALTER TABLE "call_turns" ADD CONSTRAINT "call_turns_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_phone_idx" ON "leads" USING btree ("phone");--> statement-breakpoint
ALTER TABLE "calls" ADD CONSTRAINT "calls_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE no action ON UPDATE no action;