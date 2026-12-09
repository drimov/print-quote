CREATE TABLE "spools" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "spools_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"material" text NOT NULL,
	"brand" text NOT NULL,
	"colorName" text NOT NULL,
	"color" text NOT NULL,
	"netWeightGrams" integer DEFAULT 1000 NOT NULL,
	"purchasePriceCents" integer NOT NULL,
	"alertThresholdGrams" integer DEFAULT 150 NOT NULL
);
