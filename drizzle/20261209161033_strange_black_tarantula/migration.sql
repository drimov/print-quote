ALTER TABLE "quotes" ADD COLUMN "rushSurchargePercent" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN "discountPercent" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN "minimumPriceCents" integer DEFAULT 0 NOT NULL;