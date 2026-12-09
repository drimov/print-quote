ALTER TABLE "settings" ADD COLUMN "companyName" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companyAddress" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companySiret" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "senderEmail" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companyPhone" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "companyLogo" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "minimumPriceCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "depositPercent" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "validityDays" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "leadTimeBusinessDays" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "legalNotice" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "currency" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "timeZone" text;