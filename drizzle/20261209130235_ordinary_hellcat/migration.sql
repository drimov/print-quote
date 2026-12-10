CREATE TABLE "wear_parts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "wear_parts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"printerId" integer NOT NULL,
	"name" text NOT NULL,
	"priceCents" integer NOT NULL,
	"lifetimeMinutes" integer NOT NULL,
	"usedMinutes" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wear_parts" ADD CONSTRAINT "wear_parts_printerId_printers_id_fkey" FOREIGN KEY ("printerId") REFERENCES "printers"("id") ON DELETE CASCADE;