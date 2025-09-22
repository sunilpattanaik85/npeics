import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  decimal,
  boolean,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User roles enum
export const userRoleEnum = pgEnum("user_role", ["customer", "agent", "nppo_official", "admin"]);

// Application status enum
export const applicationStatusEnum = pgEnum("application_status", [
  "draft", "submitted", "under_review", "pending_inspection", "approved", "rejected", "expired"
]);

// Application type enum
export const applicationTypeEnum = pgEnum("application_type", [
  "export_certificate", "import_permit", "inspection", "re_export", "transit", "pra_request"
]);

// PRA status enum
export const praStatusEnum = pgEnum("pra_status", [
  "requested", "literature_review", "lab_testing", "field_study", "risk_assessment", "peer_review", "completed", "cancelled"
]);

// Sample status enum
export const sampleStatusEnum = pgEnum("sample_status", [
  "collected", "in_transit", "received", "testing", "completed", "discarded"
]);

// Laboratory test status enum
export const labTestStatusEnum = pgEnum("lab_test_status", [
  "scheduled", "in_progress", "completed", "failed", "cancelled"
]);

// Users table (required for Replit Auth)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: userRoleEnum("role").notNull().default("customer"),
  organizationName: varchar("organization_name"),
  phoneNumber: varchar("phone_number"),
  address: text("address"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Facilities table
export const facilities = pgTable("facilities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  type: varchar("type").notNull(), // farm, warehouse, processing_plant, etc.
  address: text("address").notNull(),
  ownerId: varchar("owner_id").notNull().references(() => users.id),
  registrationNumber: varchar("registration_number"),
  isApproved: boolean("is_approved").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Commodities table
export const commodities = pgTable("commodities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  scientificName: varchar("scientific_name"),
  hsCode: varchar("hs_code"),
  riskCategory: varchar("risk_category").notNull().default("medium"),
  requiresInspection: boolean("requires_inspection").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Applications table
export const applications = pgTable("applications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  applicationNumber: varchar("application_number").notNull().unique(),
  type: applicationTypeEnum("type").notNull(),
  status: applicationStatusEnum("status").notNull().default("draft"),
  applicantId: varchar("applicant_id").notNull().references(() => users.id),
  commodityId: varchar("commodity_id").notNull().references(() => commodities.id),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unit: varchar("unit").notNull().default("kg"),
  originCountry: varchar("origin_country"),
  destinationCountry: varchar("destination_country"),
  facilityId: varchar("facility_id").references(() => facilities.id),
  consigneeName: varchar("consignee_name"),
  consigneeAddress: text("consignee_address"),
  portOfEntry: varchar("port_of_entry"),
  portOfExit: varchar("port_of_exit"),
  transportMethod: varchar("transport_method"),
  specialRequirements: text("special_requirements"),
  applicationFee: decimal("application_fee", { precision: 10, scale: 2 }),
  isPaid: boolean("is_paid").notNull().default(false),
  submittedAt: timestamp("submitted_at"),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  approvedBy: varchar("approved_by").references(() => users.id),
  rejectionReason: text("rejection_reason"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Inspections table
export const inspections = pgTable("inspections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  applicationId: varchar("application_id").notNull().references(() => applications.id),
  inspectorId: varchar("inspector_id").notNull().references(() => users.id),
  scheduledDate: timestamp("scheduled_date").notNull(),
  actualDate: timestamp("actual_date"),
  location: text("location").notNull(),
  status: varchar("status").notNull().default("scheduled"), // scheduled, in_progress, completed, cancelled
  findings: text("findings"),
  recommendations: text("recommendations"),
  isPassed: boolean("is_passed"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Certificates table
export const certificates = pgTable("certificates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  certificateNumber: varchar("certificate_number").notNull().unique(),
  applicationId: varchar("application_id").notNull().references(() => applications.id),
  type: varchar("type").notNull(), // phytosanitary, import_permit, etc.
  issuedDate: timestamp("issued_date").notNull(),
  expiryDate: timestamp("expiry_date").notNull(),
  issuedBy: varchar("issued_by").notNull().references(() => users.id),
  pdfPath: varchar("pdf_path"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Documents table
export const documents = pgTable("documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  applicationId: varchar("application_id").references(() => applications.id),
  facilityId: varchar("facility_id").references(() => facilities.id),
  inspectionId: varchar("inspection_id").references(() => inspections.id),
  fileName: varchar("file_name").notNull(),
  originalName: varchar("original_name").notNull(),
  mimeType: varchar("mime_type").notNull(),
  fileSize: integer("file_size").notNull(),
  filePath: varchar("file_path").notNull(),
  uploadedBy: varchar("uploaded_by").notNull().references(() => users.id),
  documentType: varchar("document_type").notNull(), // invoice, packing_list, lab_report, etc.
  createdAt: timestamp("created_at").defaultNow(),
});

// Payments table
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  applicationId: varchar("application_id").notNull().references(() => applications.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency").notNull().default("USD"),
  paymentMethod: varchar("payment_method").notNull(),
  paymentReference: varchar("payment_reference"),
  status: varchar("status").notNull().default("pending"), // pending, completed, failed, refunded
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// PRA (Pest Risk Analysis) table
export const praAnalyses = pgTable("pra_analyses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  applicationId: varchar("application_id").notNull().references(() => applications.id),
  commodityId: varchar("commodity_id").notNull().references(() => commodities.id),
  status: praStatusEnum("status").notNull().default("requested"),
  riskAssessmentLevel: varchar("risk_assessment_level").default("medium"), // low, medium, high, critical
  requestedBy: varchar("requested_by").notNull().references(() => users.id),
  assignedAnalyst: varchar("assigned_analyst").references(() => users.id),
  literatureReviewCompleted: boolean("literature_review_completed").default(false),
  fieldStudyRequired: boolean("field_study_required").default(false),
  labTestingRequired: boolean("lab_testing_required").default(false),
  peerReviewRequired: boolean("peer_review_required").default(true),
  estimatedCompletionDate: timestamp("estimated_completion_date"),
  completedAt: timestamp("completed_at"),
  conclusions: text("conclusions"),
  recommendations: text("recommendations"),
  riskScore: decimal("risk_score", { precision: 3, scale: 2 }), // 0.00 to 5.00
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Laboratory tests table
export const laboratoryTests = pgTable("laboratory_tests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  praAnalysisId: varchar("pra_analysis_id").notNull().references(() => praAnalyses.id),
  testType: varchar("test_type").notNull(), // pathogenicity, virulence, host_range, etc.
  testDescription: text("test_description").notNull(),
  status: labTestStatusEnum("status").notNull().default("scheduled"),
  scheduledDate: timestamp("scheduled_date"),
  startedDate: timestamp("started_date"),
  completedDate: timestamp("completed_date"),
  assignedTechnician: varchar("assigned_technician").references(() => users.id),
  labFacility: varchar("lab_facility").notNull(),
  methodology: text("methodology"),
  results: text("results"),
  interpretation: text("interpretation"),
  qualityControl: boolean("quality_control").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sample tracking table
export const samples = pgTable("samples", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sampleNumber: varchar("sample_number").notNull().unique(),
  praAnalysisId: varchar("pra_analysis_id").references(() => praAnalyses.id),
  laboratoryTestId: varchar("laboratory_test_id").references(() => laboratoryTests.id),
  sampleType: varchar("sample_type").notNull(), // plant_material, soil, insect, etc.
  description: text("description").notNull(),
  status: sampleStatusEnum("status").notNull().default("collected"),
  collectedBy: varchar("collected_by").references(() => users.id),
  collectionDate: timestamp("collection_date").notNull(),
  collectionLocation: text("collection_location").notNull(),
  storageConditions: varchar("storage_conditions"), // frozen, refrigerated, room_temp, etc.
  expiryDate: timestamp("expiry_date"),
  chainOfCustody: jsonb("chain_of_custody"), // JSON array of custody transfers
  testResults: jsonb("test_results"), // JSON object of test results
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// PRA Literature reviews table
export const praLiteratureReviews = pgTable("pra_literature_reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  praAnalysisId: varchar("pra_analysis_id").notNull().references(() => praAnalyses.id),
  title: varchar("title").notNull(),
  authors: varchar("authors"),
  publication: varchar("publication"),
  publicationYear: integer("publication_year"),
  doi: varchar("doi"),
  url: varchar("url"),
  summary: text("summary"),
  relevanceScore: integer("relevance_score"), // 1-5 scale
  keyFindings: text("key_findings"),
  addedBy: varchar("added_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// PRA Risk assessments table
export const praRiskAssessments = pgTable("pra_risk_assessments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  praAnalysisId: varchar("pra_analysis_id").notNull().references(() => praAnalyses.id),
  riskCategory: varchar("risk_category").notNull(), // entry, establishment, spread, impact
  description: text("description").notNull(),
  likelihood: varchar("likelihood").notNull(), // very_low, low, medium, high, very_high
  consequence: varchar("consequence").notNull(), // minimal, minor, moderate, major, severe
  riskRating: varchar("risk_rating").notNull(), // negligible, low, medium, high, extreme
  mitigationMeasures: text("mitigation_measures"),
  uncertainties: text("uncertainties"),
  assessedBy: varchar("assessed_by").notNull().references(() => users.id),
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  applications: many(applications),
  facilities: many(facilities),
  inspections: many(inspections),
  certificates: many(certificates),
  documents: many(documents),
  praAnalyses: many(praAnalyses),
  laboratoryTests: many(laboratoryTests),
  samples: many(samples),
  praLiteratureReviews: many(praLiteratureReviews),
  praRiskAssessments: many(praRiskAssessments),
}));

export const facilitiesRelations = relations(facilities, ({ one, many }) => ({
  owner: one(users, {
    fields: [facilities.ownerId],
    references: [users.id],
  }),
  applications: many(applications),
  documents: many(documents),
}));

export const commoditiesRelations = relations(commodities, ({ many }) => ({
  applications: many(applications),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  applicant: one(users, {
    fields: [applications.applicantId],
    references: [users.id],
  }),
  commodity: one(commodities, {
    fields: [applications.commodityId],
    references: [commodities.id],
  }),
  facility: one(facilities, {
    fields: [applications.facilityId],
    references: [facilities.id],
  }),
  reviewer: one(users, {
    fields: [applications.reviewedBy],
    references: [users.id],
  }),
  approver: one(users, {
    fields: [applications.approvedBy],
    references: [users.id],
  }),
  inspections: many(inspections),
  certificates: many(certificates),
  documents: many(documents),
  payments: many(payments),
  praAnalyses: many(praAnalyses),
}));

export const inspectionsRelations = relations(inspections, ({ one, many }) => ({
  application: one(applications, {
    fields: [inspections.applicationId],
    references: [applications.id],
  }),
  inspector: one(users, {
    fields: [inspections.inspectorId],
    references: [users.id],
  }),
  documents: many(documents),
}));

export const certificatesRelations = relations(certificates, ({ one }) => ({
  application: one(applications, {
    fields: [certificates.applicationId],
    references: [applications.id],
  }),
  issuedByUser: one(users, {
    fields: [certificates.issuedBy],
    references: [users.id],
  }),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  application: one(applications, {
    fields: [documents.applicationId],
    references: [applications.id],
  }),
  facility: one(facilities, {
    fields: [documents.facilityId],
    references: [facilities.id],
  }),
  inspection: one(inspections, {
    fields: [documents.inspectionId],
    references: [inspections.id],
  }),
  uploadedByUser: one(users, {
    fields: [documents.uploadedBy],
    references: [users.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  application: one(applications, {
    fields: [payments.applicationId],
    references: [applications.id],
  }),
}));

// PRA Relations
export const praAnalysesRelations = relations(praAnalyses, ({ one, many }) => ({
  application: one(applications, {
    fields: [praAnalyses.applicationId],
    references: [applications.id],
  }),
  commodity: one(commodities, {
    fields: [praAnalyses.commodityId],
    references: [commodities.id],
  }),
  requestedByUser: one(users, {
    fields: [praAnalyses.requestedBy],
    references: [users.id],
  }),
  assignedAnalystUser: one(users, {
    fields: [praAnalyses.assignedAnalyst],
    references: [users.id],
  }),
  laboratoryTests: many(laboratoryTests),
  samples: many(samples),
  literatureReviews: many(praLiteratureReviews),
  riskAssessments: many(praRiskAssessments),
}));

export const laboratoryTestsRelations = relations(laboratoryTests, ({ one, many }) => ({
  praAnalysis: one(praAnalyses, {
    fields: [laboratoryTests.praAnalysisId],
    references: [praAnalyses.id],
  }),
  assignedTechnicianUser: one(users, {
    fields: [laboratoryTests.assignedTechnician],
    references: [users.id],
  }),
  samples: many(samples),
}));

export const samplesRelations = relations(samples, ({ one }) => ({
  praAnalysis: one(praAnalyses, {
    fields: [samples.praAnalysisId],
    references: [praAnalyses.id],
  }),
  laboratoryTest: one(laboratoryTests, {
    fields: [samples.laboratoryTestId],
    references: [laboratoryTests.id],
  }),
  collectedByUser: one(users, {
    fields: [samples.collectedBy],
    references: [users.id],
  }),
}));

export const praLiteratureReviewsRelations = relations(praLiteratureReviews, ({ one }) => ({
  praAnalysis: one(praAnalyses, {
    fields: [praLiteratureReviews.praAnalysisId],
    references: [praAnalyses.id],
  }),
  addedByUser: one(users, {
    fields: [praLiteratureReviews.addedBy],
    references: [users.id],
  }),
}));

export const praRiskAssessmentsRelations = relations(praRiskAssessments, ({ one }) => ({
  praAnalysis: one(praAnalyses, {
    fields: [praRiskAssessments.praAnalysisId],
    references: [praAnalyses.id],
  }),
  assessedByUser: one(users, {
    fields: [praRiskAssessments.assessedBy],
    references: [users.id],
  }),
  reviewedByUser: one(users, {
    fields: [praRiskAssessments.reviewedBy],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFacilitySchema = createInsertSchema(facilities).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCommoditySchema = createInsertSchema(commodities).omit({ id: true, createdAt: true });
export const insertApplicationSchema = createInsertSchema(applications).omit({ id: true, applicationNumber: true, createdAt: true, updatedAt: true });
export const insertInspectionSchema = createInsertSchema(inspections).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCertificateSchema = createInsertSchema(certificates).omit({ id: true, certificateNumber: true, createdAt: true, updatedAt: true });
export const insertDocumentSchema = createInsertSchema(documents).omit({ id: true, createdAt: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ id: true, createdAt: true, updatedAt: true });

// PRA Insert schemas
export const insertPraAnalysisSchema = createInsertSchema(praAnalyses).omit({ id: true, createdAt: true, updatedAt: true });
export const insertLaboratoryTestSchema = createInsertSchema(laboratoryTests).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSampleSchema = createInsertSchema(samples).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPraLiteratureReviewSchema = createInsertSchema(praLiteratureReviews).omit({ id: true, createdAt: true });
export const insertPraRiskAssessmentSchema = createInsertSchema(praRiskAssessments).omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertFacility = z.infer<typeof insertFacilitySchema>;
export type Facility = typeof facilities.$inferSelect;
export type InsertCommodity = z.infer<typeof insertCommoditySchema>;
export type Commodity = typeof commodities.$inferSelect;
export type InsertApplication = z.infer<typeof insertApplicationSchema>;
export type Application = typeof applications.$inferSelect;
export type ApplicationWithRelations = Application & {
  applicant?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    organizationName: string | null;
  };
  commodity?: {
    id: string;
    name: string;
    scientificName: string | null;
    hsCode: string | null;
    riskCategory: string;
  };
  facility?: {
    id: string;
    name: string;
    type: string;
    address: string;
  } | null;
};
export type InsertInspection = z.infer<typeof insertInspectionSchema>;
export type Inspection = typeof inspections.$inferSelect;
export type InsertCertificate = z.infer<typeof insertCertificateSchema>;
export type Certificate = typeof certificates.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

// PRA Types
export type InsertPraAnalysis = z.infer<typeof insertPraAnalysisSchema>;
export type PraAnalysis = typeof praAnalyses.$inferSelect;
export type InsertLaboratoryTest = z.infer<typeof insertLaboratoryTestSchema>;
export type LaboratoryTest = typeof laboratoryTests.$inferSelect;
export type InsertSample = z.infer<typeof insertSampleSchema>;
export type Sample = typeof samples.$inferSelect;
export type InsertPraLiteratureReview = z.infer<typeof insertPraLiteratureReviewSchema>;
export type PraLiteratureReview = typeof praLiteratureReviews.$inferSelect;
export type InsertPraRiskAssessment = z.infer<typeof insertPraRiskAssessmentSchema>;
export type PraRiskAssessment = typeof praRiskAssessments.$inferSelect;
