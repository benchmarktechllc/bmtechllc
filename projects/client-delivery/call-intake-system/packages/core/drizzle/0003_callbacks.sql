CREATE TYPE "public"."callback_role" AS ENUM('attorney', 'admin_staff');--> statement-breakpoint
CREATE TYPE "public"."callback_window" AS ENUM('morning', 'afternoon', 'anytime');--> statement-breakpoint
CREATE TABLE "callbacks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"call_id" uuid NOT NULL,
	"preferred_date" date NOT NULL,
	"window" "callback_window" NOT NULL,
	"target_role" "callback_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "callbacks_call_id_unique" UNIQUE("call_id")
);
--> statement-breakpoint
ALTER TABLE "callbacks" ADD CONSTRAINT "callbacks_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE cascade ON UPDATE no action;