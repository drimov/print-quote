ALTER TABLE "settings" ADD COLUMN "companyLogoMimeType" text;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "companyLogo" SET DATA TYPE bytea USING "companyLogo"::bytea;