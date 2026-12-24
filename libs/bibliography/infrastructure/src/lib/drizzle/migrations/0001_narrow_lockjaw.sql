CREATE TABLE "full_records" (
	"record_id" text PRIMARY KEY NOT NULL,
	"raw" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
