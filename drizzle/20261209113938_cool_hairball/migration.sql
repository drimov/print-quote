CREATE TABLE "weighings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "weighings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"spoolId" integer NOT NULL,
	"weighedGrams" integer NOT NULL,
	"emptySpoolGrams" integer NOT NULL,
	"weighedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "weighings" ADD CONSTRAINT "weighings_spoolId_spools_id_fkey" FOREIGN KEY ("spoolId") REFERENCES "spools"("id");