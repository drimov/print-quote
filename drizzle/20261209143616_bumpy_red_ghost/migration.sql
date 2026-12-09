CREATE TABLE "wear_part_replacements" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "wear_part_replacements_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"wearPartId" integer NOT NULL,
	"replacedOn" date NOT NULL,
	"priceCents" integer NOT NULL,
	"usedMinutes" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wear_part_replacements" ADD CONSTRAINT "wear_part_replacements_wearPartId_wear_parts_id_fkey" FOREIGN KEY ("wearPartId") REFERENCES "wear_parts"("id") ON DELETE CASCADE;