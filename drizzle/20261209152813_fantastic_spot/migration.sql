CREATE TABLE "quote_day_counters" (
	"day" date PRIMARY KEY,
	"lastNumber" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_lines" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "quote_lines_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"quoteId" integer NOT NULL,
	"slicedFileId" integer NOT NULL,
	"spoolId" integer NOT NULL,
	"printerId" integer NOT NULL,
	"name" text NOT NULL,
	"quantity" integer NOT NULL,
	"realMarginPercent" integer NOT NULL,
	"designMinutes" integer NOT NULL,
	"slicerMinutes" integer NOT NULL,
	"launchMinutes" integer NOT NULL,
	"removalMinutes" integer NOT NULL,
	"finishingMinutes" integer NOT NULL,
	"qualityMinutes" integer NOT NULL,
	"otherCostsCents" integer NOT NULL,
	"spoolName" text NOT NULL,
	"printerModel" text NOT NULL,
	"filamentHundredthsGrams" integer NOT NULL,
	"plates" integer NOT NULL,
	"plateSeconds" integer NOT NULL,
	"filamentCents" integer NOT NULL,
	"electricityCents" integer NOT NULL,
	"machineWearCents" integer NOT NULL,
	"consumablesCents" integer NOT NULL,
	"fixedCostsCents" integer NOT NULL,
	"laborRateDesignCents" integer NOT NULL,
	"laborRateSlicerCents" integer NOT NULL,
	"laborRateLaunchCents" integer NOT NULL,
	"laborRateRemovalCents" integer NOT NULL,
	"laborRateFinishingCents" integer NOT NULL,
	"laborRateQualityCents" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "quotes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"issuedOn" date NOT NULL,
	"dayNumber" integer NOT NULL,
	"clientId" integer NOT NULL,
	"subject" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"validityDays" integer NOT NULL,
	"depositPercent" integer NOT NULL,
	"leadTimeBusinessDays" integer NOT NULL,
	CONSTRAINT "quotes_issuedOn_dayNumber_unique" UNIQUE("issuedOn","dayNumber")
);
--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_quoteId_quotes_id_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_slicedFileId_sliced_files_id_fkey" FOREIGN KEY ("slicedFileId") REFERENCES "sliced_files"("id");--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_spoolId_spools_id_fkey" FOREIGN KEY ("spoolId") REFERENCES "spools"("id");--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_printerId_printers_id_fkey" FOREIGN KEY ("printerId") REFERENCES "printers"("id");--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_clientId_clients_id_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id");