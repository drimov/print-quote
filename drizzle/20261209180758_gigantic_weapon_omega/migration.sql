CREATE TABLE "prints" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "prints_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"quoteLineId" integer NOT NULL,
	"spoolId" integer NOT NULL,
	"printedOn" date NOT NULL,
	"grams" integer NOT NULL,
	"failed" boolean NOT NULL,
	"minutes" integer NOT NULL,
	"costCents" integer NOT NULL,
	"recordedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prints" ADD CONSTRAINT "prints_quoteLineId_quote_lines_id_fkey" FOREIGN KEY ("quoteLineId") REFERENCES "quote_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "prints" ADD CONSTRAINT "prints_spoolId_spools_id_fkey" FOREIGN KEY ("spoolId") REFERENCES "spools"("id");