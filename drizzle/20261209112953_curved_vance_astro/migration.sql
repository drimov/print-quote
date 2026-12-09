ALTER TABLE "settings" ADD COLUMN "laborRateDesignCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "laborRateSlicerCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "laborRateLaunchCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "laborRateRemovalCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "laborRateFinishingCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "laborRateQualityCents" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "kwhPriceTenThousandths" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "consumablesCentsPerHour" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "failurePercentPla" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "failurePercentPetg" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "failurePercentAbsAsa" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "failurePercentTpu" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "wearFactorNormalHundredths" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "wearFactorTpuHundredths" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "wearFactorAbrasiveHundredths" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "wearFactorGlowHundredths" integer;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "roundPrintTimeUp" boolean;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "rentCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "propertyTaxCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "chargesCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "insuranceCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "softwareCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "internetPhoneCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "equipmentCents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "printMinutesPerMonth" DROP NOT NULL;