CREATE INDEX "prints_quoteLineId_index" ON "prints" ("quoteLineId");--> statement-breakpoint
CREATE INDEX "prints_printedOn_index" ON "prints" ("printedOn");--> statement-breakpoint
CREATE INDEX "quote_lines_quoteId_index" ON "quote_lines" ("quoteId");--> statement-breakpoint
CREATE INDEX "quotes_clientId_index" ON "quotes" ("clientId");--> statement-breakpoint
CREATE INDEX "quotes_replacedById_index" ON "quotes" ("replacedById");--> statement-breakpoint
CREATE INDEX "wear_part_replacements_wearPartId_recordedAt_index" ON "wear_part_replacements" ("wearPartId","recordedAt");--> statement-breakpoint
CREATE INDEX "wear_parts_printerId_index" ON "wear_parts" ("printerId");--> statement-breakpoint
CREATE INDEX "weighings_spoolId_id_index" ON "weighings" ("spoolId","id" DESC);