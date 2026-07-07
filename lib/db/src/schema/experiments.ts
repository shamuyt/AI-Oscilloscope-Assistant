import { pgTable, text, serial, timestamp, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const experimentsTable = pgTable("experiments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  studentName: text("student_name"),
  signalType: text("signal_type").notNull(),
  frequency: real("frequency"),
  amplitude: real("amplitude"),
  sampleRate: integer("sample_rate").notNull().default(44100),
  duration: real("duration").notNull().default(1),
  samplesJson: text("samples_json"),
  analysisJson: text("analysis_json"),
  classificationJson: text("classification_json"),
  faultsJson: text("faults_json"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertExperimentSchema = createInsertSchema(experimentsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertExperiment = z.infer<typeof insertExperimentSchema>;
export type Experiment = typeof experimentsTable.$inferSelect;
