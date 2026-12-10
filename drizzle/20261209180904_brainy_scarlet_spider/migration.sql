ALTER TABLE "quotes" ADD COLUMN "cancelledAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN "replacedById" integer;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_replacedById_quotes_id_fkey" FOREIGN KEY ("replacedById") REFERENCES "quotes"("id");