CREATE TABLE "settings" (
	"id" integer PRIMARY KEY,
	"rentCents" integer NOT NULL,
	"propertyTaxCents" integer NOT NULL,
	"chargesCents" integer NOT NULL,
	"insuranceCents" integer NOT NULL,
	"softwareCents" integer NOT NULL,
	"internetPhoneCents" integer NOT NULL,
	"equipmentCents" integer NOT NULL,
	"printMinutesPerMonth" integer NOT NULL
);
