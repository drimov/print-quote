CREATE TABLE "products" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "products_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"slicedFileId" integer NOT NULL,
	"designMinutes" integer NOT NULL,
	"slicerMinutes" integer NOT NULL,
	"launchMinutes" integer NOT NULL,
	"removalMinutes" integer NOT NULL,
	"finishingMinutes" integer NOT NULL,
	"qualityMinutes" integer NOT NULL,
	"realMarginPercent" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_slicedFileId_sliced_files_id_fkey" FOREIGN KEY ("slicedFileId") REFERENCES "sliced_files"("id");