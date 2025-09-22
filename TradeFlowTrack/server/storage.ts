import {
  users,
  facilities,
  commodities,
  applications,
  inspections,
  certificates,
  documents,
  payments,
  praAnalyses,
  laboratoryTests,
  samples,
  praLiteratureReviews,
  praRiskAssessments,
  type User,
  type UpsertUser,
  type InsertFacility,
  type Facility,
  type InsertCommodity,
  type Commodity,
  type InsertApplication,
  type Application,
  type ApplicationWithRelations,
  type InsertInspection,
  type Inspection,
  type InsertCertificate,
  type Certificate,
  type InsertDocument,
  type Document,
  type InsertPayment,
  type Payment,
  type InsertPraAnalysis,
  type PraAnalysis,
  type InsertLaboratoryTest,
  type LaboratoryTest,
  type InsertSample,
  type Sample,
  type InsertPraLiteratureReview,
  type PraLiteratureReview,
  type InsertPraRiskAssessment,
  type PraRiskAssessment,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, asc, and, or, ilike, count, sum, gte, lte } from "drizzle-orm";

// Interface for storage operations
export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUsers(): Promise<User[]>;
  updateUserRole(id: string, role: string): Promise<User>;
  
  // Facility operations
  createFacility(facility: InsertFacility): Promise<Facility>;
  getFacilities(ownerId?: string): Promise<Facility[]>;
  getFacility(id: string): Promise<Facility | undefined>;
  updateFacility(id: string, updates: Partial<InsertFacility>): Promise<Facility>;
  deleteFacility(id: string): Promise<void>;
  
  // Commodity operations
  createCommodity(commodity: InsertCommodity): Promise<Commodity>;
  getCommodities(): Promise<Commodity[]>;
  getCommodity(id: string): Promise<Commodity | undefined>;
  
  // Application operations
  createApplication(application: InsertApplication): Promise<Application>;
  getApplications(filters?: { 
    applicantId?: string; 
    status?: string; 
    type?: string;
    limit?: number;
    offset?: number;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ applications: ApplicationWithRelations[]; total: number }>;
  
  // Advanced search across multiple entities
  advancedSearch(params: {
    query?: string;
    entityTypes?: ('applications' | 'certificates' | 'facilities' | 'users')[];
    filters?: {
      dateFrom?: string;
      dateTo?: string;
      status?: string;
      type?: string;
      country?: string;
    };
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  }): Promise<{
    applications: Application[];
    certificates: Certificate[];
    facilities: Facility[];
    users: User[];
    total: number;
  }>;
  getApplication(id: string): Promise<Application | undefined>;
  getApplicationByNumber(applicationNumber: string): Promise<Application | undefined>;
  updateApplication(id: string, updates: Partial<InsertApplication>): Promise<Application>;
  deleteApplication(id: string): Promise<void>;
  
  // Inspection operations
  createInspection(inspection: InsertInspection): Promise<Inspection>;
  getInspections(filters?: { 
    applicationId?: string; 
    inspectorId?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ inspections: Inspection[]; total: number }>;
  getInspection(id: string): Promise<Inspection | undefined>;
  updateInspection(id: string, updates: Partial<InsertInspection>): Promise<Inspection>;
  
  // Certificate operations
  createCertificate(certificate: InsertCertificate): Promise<Certificate>;
  getCertificates(applicationId?: string): Promise<Certificate[]>;
  getCertificate(id: string): Promise<Certificate | undefined>;
  getCertificateByNumber(certificateNumber: string): Promise<Certificate | undefined>;
  updateCertificate(id: string, updates: Partial<InsertCertificate>): Promise<Certificate>;
  
  // Document operations
  createDocument(document: InsertDocument): Promise<Document>;
  getDocuments(filters?: {
    applicationId?: string;
    facilityId?: string;
    inspectionId?: string;
  }): Promise<Document[]>;
  getDocument(id: string): Promise<Document | undefined>;
  deleteDocument(id: string): Promise<void>;
  
  // Payment operations
  createPayment(payment: InsertPayment): Promise<Payment>;
  getPayments(applicationId?: string): Promise<Payment[]>;
  getPayment(id: string): Promise<Payment | undefined>;
  updatePayment(id: string, updates: Partial<InsertPayment>): Promise<Payment>;
  
  // Dashboard statistics
  getDashboardStats(userId?: string, role?: string): Promise<{
    totalApplications: number;
    pendingReviews: number;
    certificatesIssued: number;
    revenue: number;
  }>;

  // PRA operations
  createPraAnalysis(praAnalysis: InsertPraAnalysis): Promise<PraAnalysis>;
  getPraAnalyses(filters?: {
    applicationId?: string;
    status?: string;
    assignedAnalyst?: string;
    priority?: string; // riskAssessmentLevel
    search?: string; // search across pest concerns, conclusions, recommendations
    limit?: number;
    offset?: number;
  }): Promise<{ analyses: PraAnalysis[]; total: number }>;
  getPraAnalysis(id: string): Promise<PraAnalysis | undefined>;
  updatePraAnalysis(id: string, updates: Partial<InsertPraAnalysis>): Promise<PraAnalysis>;
  
  // Laboratory test operations
  createLaboratoryTest(test: InsertLaboratoryTest): Promise<LaboratoryTest>;
  getLaboratoryTests(praAnalysisId?: string): Promise<LaboratoryTest[]>;
  getLaboratoryTest(id: string): Promise<LaboratoryTest | undefined>;
  updateLaboratoryTest(id: string, updates: Partial<InsertLaboratoryTest>): Promise<LaboratoryTest>;
  
  // Sample operations
  createSample(sample: InsertSample): Promise<Sample>;
  getSamples(filters?: {
    praAnalysisId?: string;
    laboratoryTestId?: string;
    status?: string;
  }): Promise<Sample[]>;
  getSample(id: string): Promise<Sample | undefined>;
  updateSample(id: string, updates: Partial<InsertSample>): Promise<Sample>;
  
  // Literature review operations
  createPraLiteratureReview(review: InsertPraLiteratureReview): Promise<PraLiteratureReview>;
  getPraLiteratureReviews(praAnalysisId: string): Promise<PraLiteratureReview[]>;
  getPraLiteratureReview(id: string): Promise<PraLiteratureReview | undefined>;
  deletePraLiteratureReview(id: string): Promise<void>;
  
  // Risk assessment operations
  createPraRiskAssessment(assessment: InsertPraRiskAssessment): Promise<PraRiskAssessment>;
  getPraRiskAssessments(praAnalysisId: string): Promise<PraRiskAssessment[]>;
  getPraRiskAssessment(id: string): Promise<PraRiskAssessment | undefined>;
  updatePraRiskAssessment(id: string, updates: Partial<InsertPraRiskAssessment>): Promise<PraRiskAssessment>;
  deletePraRiskAssessment(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    try {
      // Use primary key (id) as conflict target since OIDC provides consistent user IDs
      const { id, ...updateData } = userData;
      const [user] = await db
        .insert(users)
        .values(userData)
        .onConflictDoUpdate({
          target: users.id,
          set: {
            ...updateData,
            updatedAt: new Date(),
          },
        })
        .returning();
      return user;
    } catch (error) {
      console.error("Error upserting user:", error);
      throw error;
    }
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(asc(users.email));
  }

  async updateUserRole(id: string, role: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ role: role as any, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    
    if (!user) {
      throw new Error("User not found");
    }
    
    return user;
  }

  // Facility operations
  async createFacility(facility: InsertFacility): Promise<Facility> {
    const [newFacility] = await db.insert(facilities).values(facility).returning();
    return newFacility;
  }

  async getFacilities(ownerId?: string): Promise<Facility[]> {
    if (ownerId) {
      return await db.select().from(facilities).where(eq(facilities.ownerId, ownerId));
    }
    return await db.select().from(facilities);
  }

  async getFacility(id: string): Promise<Facility | undefined> {
    const [facility] = await db.select().from(facilities).where(eq(facilities.id, id));
    return facility;
  }

  async updateFacility(id: string, updates: Partial<InsertFacility>): Promise<Facility> {
    const [facility] = await db
      .update(facilities)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(facilities.id, id))
      .returning();
    return facility;
  }

  async deleteFacility(id: string): Promise<void> {
    await db.delete(facilities).where(eq(facilities.id, id));
  }

  // Commodity operations
  async createCommodity(commodity: InsertCommodity): Promise<Commodity> {
    const [newCommodity] = await db.insert(commodities).values(commodity).returning();
    return newCommodity;
  }

  async getCommodities(): Promise<Commodity[]> {
    return await db.select().from(commodities).orderBy(commodities.name);
  }

  async getCommodity(id: string): Promise<Commodity | undefined> {
    const [commodity] = await db.select().from(commodities).where(eq(commodities.id, id));
    return commodity;
  }

  // Application operations
  async createApplication(application: InsertApplication): Promise<Application> {
    // Generate application number
    const year = new Date().getFullYear();
    const prefix = application.type === 'export_certificate' ? 'EXP' : 
                  application.type === 'import_permit' ? 'IMP' : 
                  application.type === 'inspection' ? 'INS' : 'APP';
    
    const countResult = await db.select({ count: count() }).from(applications)
      .where(and(
        eq(applications.type, application.type),
        ilike(applications.applicationNumber, `${prefix}-${year}-%`)
      ));
    
    const applicationNumber = `${prefix}-${year}-${String(countResult[0].count + 1).padStart(3, '0')}`;

    const [newApplication] = await db.insert(applications).values({
      ...application,
      applicationNumber,
    }).returning();
    return newApplication;
  }

  async getApplications(filters?: { 
    applicantId?: string; 
    status?: string; 
    type?: string;
    limit?: number;
    offset?: number;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ applications: ApplicationWithRelations[]; total: number }> {
    // Build where clause for count query
    const buildWhereClause = () => {
      const conditions = [];
      
      if (filters?.applicantId) {
        conditions.push(eq(applications.applicantId, filters.applicantId));
      }
      if (filters?.status) {
        conditions.push(eq(applications.status, filters.status as any));
      }
      if (filters?.type) {
        conditions.push(eq(applications.type, filters.type as any));
      }
      
      if (filters?.search) {
        const searchTerm = `%${filters.search}%`;
        conditions.push(
          or(
            ilike(applications.applicationNumber, searchTerm),
            ilike(applications.consigneeName, searchTerm),
            ilike(applications.originCountry, searchTerm),
            ilike(applications.destinationCountry, searchTerm),
            ilike(applications.portOfEntry, searchTerm),
            ilike(applications.portOfExit, searchTerm)
          )
        );
      }
      
      if (filters?.dateFrom) {
        conditions.push(gte(applications.createdAt, new Date(filters.dateFrom)));
      }
      
      if (filters?.dateTo) {
        conditions.push(lte(applications.createdAt, new Date(filters.dateTo)));
      }
      
      return conditions.length > 0 ? and(...conditions) : undefined;
    };

    const [applicationsData, totalData] = await Promise.all([
      db.query.applications.findMany({
        where: buildWhereClause(),
        orderBy: (applications, { asc, desc }) => {
          const sortOrder = filters?.sortOrder === 'asc' ? asc : desc;
          
          switch (filters?.sortBy) {
            case 'applicationNumber':
              return sortOrder(applications.applicationNumber);
            case 'status':
              return sortOrder(applications.status);
            case 'type':
              return sortOrder(applications.type);
            case 'submittedAt':
              return sortOrder(applications.submittedAt);
            default:
              return desc(applications.createdAt);
          }
        },
        limit: filters?.limit || 50,
        offset: filters?.offset || 0,
        with: {
          applicant: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              organizationName: true,
            },
          },
          commodity: {
            columns: {
              id: true,
              name: true,
              scientificName: true,
              hsCode: true,
              riskCategory: true,
            },
          },
          facility: {
            columns: {
              id: true,
              name: true,
              type: true,
              address: true,
            },
          },
        },
      }),
      db.select({ count: count() }).from(applications).where(buildWhereClause())
    ]);

    return {
      applications: applicationsData,
      total: totalData[0].count
    };
  }

  async advancedSearch(params: {
    query?: string;
    entityTypes?: ('applications' | 'certificates' | 'facilities' | 'users')[];
    filters?: {
      dateFrom?: string;
      dateTo?: string;
      status?: string;
      type?: string;
      country?: string;
    };
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  }): Promise<{
    applications: Application[];
    certificates: Certificate[];
    facilities: Facility[];
    users: User[];
    total: number;
  }> {
    const searchTerm = params.query ? `%${params.query}%` : undefined;
    const entityTypes = params.entityTypes || ['applications', 'certificates', 'facilities', 'users'];
    const limit = params.limit || 20;
    const offset = params.offset || 0;
    
    const results = {
      applications: [] as Application[],
      certificates: [] as Certificate[],
      facilities: [] as Facility[],
      users: [] as User[],
      total: 0
    };

    // Search Applications
    if (entityTypes.includes('applications')) {
      const conditions = [];
      
      if (searchTerm) {
        conditions.push(
          or(
            ilike(applications.applicationNumber, searchTerm),
            ilike(applications.consigneeName, searchTerm),
            ilike(applications.originCountry, searchTerm),
            ilike(applications.destinationCountry, searchTerm)
          )
        );
      }
      
      if (params.filters?.status) {
        conditions.push(eq(applications.status, params.filters.status as any));
      }
      
      if (params.filters?.type) {
        conditions.push(eq(applications.type, params.filters.type as any));
      }
      
      if (params.filters?.country) {
        conditions.push(
          or(
            ilike(applications.originCountry, `%${params.filters.country}%`),
            ilike(applications.destinationCountry, `%${params.filters.country}%`)
          )
        );
      }
      
      if (params.filters?.dateFrom) {
        conditions.push(gte(applications.createdAt, new Date(params.filters.dateFrom)));
      }
      
      if (params.filters?.dateTo) {
        conditions.push(lte(applications.createdAt, new Date(params.filters.dateTo)));
      }
      
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      
      results.applications = await db.select().from(applications)
        .where(whereClause)
        .limit(Math.ceil(limit / entityTypes.length))
        .offset(offset);
    }

    // Search Certificates
    if (entityTypes.includes('certificates')) {
      const conditions = [];
      
      if (searchTerm) {
        conditions.push(
          or(
            ilike(certificates.certificateNumber, searchTerm),
            ilike(certificates.type, searchTerm)
          )
        );
      }
      
      if (params.filters?.dateFrom) {
        conditions.push(gte(certificates.createdAt, new Date(params.filters.dateFrom)));
      }
      
      if (params.filters?.dateTo) {
        conditions.push(lte(certificates.createdAt, new Date(params.filters.dateTo)));
      }
      
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      
      results.certificates = await db.select().from(certificates)
        .where(whereClause)
        .limit(Math.ceil(limit / entityTypes.length))
        .offset(offset);
    }

    // Search Facilities
    if (entityTypes.includes('facilities')) {
      const conditions = [];
      
      if (searchTerm) {
        conditions.push(
          or(
            ilike(facilities.name, searchTerm),
            ilike(facilities.type, searchTerm),
            ilike(facilities.address, searchTerm)
          )
        );
      }
      
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      
      results.facilities = await db.select().from(facilities)
        .where(whereClause)
        .limit(Math.ceil(limit / entityTypes.length))
        .offset(offset);
    }

    // Search Users
    if (entityTypes.includes('users')) {
      const conditions = [];
      
      if (searchTerm) {
        conditions.push(
          or(
            ilike(users.firstName, searchTerm),
            ilike(users.lastName, searchTerm),
            ilike(users.email, searchTerm),
            ilike(users.organizationName, searchTerm)
          )
        );
      }
      
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      
      results.users = await db.select().from(users)
        .where(whereClause)
        .limit(Math.ceil(limit / entityTypes.length))
        .offset(offset);
    }

    results.total = results.applications.length + results.certificates.length + 
                   results.facilities.length + results.users.length;

    return results;
  }

  async getApplication(id: string): Promise<Application | undefined> {
    const application = await db.query.applications.findFirst({
      where: eq(applications.id, id),
      with: {
        applicant: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            organizationName: true,
          },
        },
        commodity: {
          columns: {
            id: true,
            name: true,
            scientificName: true,
            hsCode: true,
            riskCategory: true,
          },
        },
        facility: {
          columns: {
            id: true,
            name: true,
            type: true,
            address: true,
          },
        },
      },
    });
    return application;
  }

  async getApplicationByNumber(applicationNumber: string): Promise<Application | undefined> {
    const [application] = await db.select().from(applications)
      .where(eq(applications.applicationNumber, applicationNumber));
    return application;
  }

  async updateApplication(id: string, updates: Partial<InsertApplication>): Promise<Application> {
    const [application] = await db
      .update(applications)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(applications.id, id))
      .returning();
    return application;
  }

  async deleteApplication(id: string): Promise<void> {
    await db.delete(applications).where(eq(applications.id, id));
  }

  // Inspection operations
  async createInspection(inspection: InsertInspection): Promise<Inspection> {
    const [newInspection] = await db.insert(inspections).values(inspection).returning();
    return newInspection;
  }

  async getInspections(filters?: { 
    applicationId?: string; 
    inspectorId?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ inspections: Inspection[]; total: number }> {
    const conditions = [];
    
    if (filters?.applicationId) {
      conditions.push(eq(inspections.applicationId, filters.applicationId));
    }
    if (filters?.inspectorId) {
      conditions.push(eq(inspections.inspectorId, filters.inspectorId));
    }
    if (filters?.status) {
      conditions.push(eq(inspections.status, filters.status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [inspectionsData, totalData] = await Promise.all([
      db.select().from(inspections)
        .where(whereClause)
        .orderBy(desc(inspections.scheduledDate))
        .limit(filters?.limit || 50)
        .offset(filters?.offset || 0),
      db.select({ count: count() }).from(inspections).where(whereClause)
    ]);

    return {
      inspections: inspectionsData,
      total: totalData[0].count
    };
  }

  async getInspection(id: string): Promise<Inspection | undefined> {
    const [inspection] = await db.select().from(inspections).where(eq(inspections.id, id));
    return inspection;
  }

  async updateInspection(id: string, updates: Partial<InsertInspection>): Promise<Inspection> {
    const [inspection] = await db
      .update(inspections)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(inspections.id, id))
      .returning();
    return inspection;
  }

  // Certificate operations
  async createCertificate(certificate: InsertCertificate): Promise<Certificate> {
    // Generate unique certificate number atomically
    const year = new Date().getFullYear();
    const prefix = certificate.type === 'phytosanitary_certificate' ? 'PHY' : 'CERT';
    
    // Retry loop for unique certificate number generation
    let attempts = 0;
    const maxAttempts = 10;
    
    while (attempts < maxAttempts) {
      try {
        const countResult = await db.select({ count: count() }).from(certificates)
          .where(ilike(certificates.certificateNumber, `${prefix}-${year}-%`));
        
        const certificateNumber = `${prefix}-${year}-${String(countResult[0].count + 1).padStart(4, '0')}`;

        const [newCertificate] = await db.insert(certificates).values({
          ...certificate,
          certificateNumber,
        }).returning();
        
        return newCertificate;
      } catch (error: any) {
        // Check if it's a unique constraint violation
        if (error.code === '23505' && error.constraint?.includes('certificate_number')) {
          attempts++;
          if (attempts >= maxAttempts) {
            throw new Error('Failed to generate unique certificate number after multiple attempts');
          }
          // Small delay before retry
          await new Promise(resolve => setTimeout(resolve, 10 * attempts));
          continue;
        }
        throw error;
      }
    }
    
    throw new Error('Failed to create certificate: exceeded maximum attempts');
  }

  async getCertificates(applicationId?: string): Promise<Certificate[]> {
    if (applicationId) {
      return await db.select().from(certificates)
        .where(eq(certificates.applicationId, applicationId))
        .orderBy(desc(certificates.issuedDate));
    }
    return await db.select().from(certificates).orderBy(desc(certificates.issuedDate));
  }

  async getCertificate(id: string): Promise<Certificate | undefined> {
    const [certificate] = await db.select().from(certificates).where(eq(certificates.id, id));
    return certificate;
  }

  async getCertificateByNumber(certificateNumber: string): Promise<Certificate | undefined> {
    const [certificate] = await db.select().from(certificates)
      .where(eq(certificates.certificateNumber, certificateNumber));
    return certificate;
  }

  async updateCertificate(id: string, updates: Partial<InsertCertificate>): Promise<Certificate> {
    const [certificate] = await db
      .update(certificates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(certificates.id, id))
      .returning();
    return certificate;
  }


  // Document operations
  async createDocument(document: InsertDocument): Promise<Document> {
    const [newDocument] = await db.insert(documents).values(document).returning();
    return newDocument;
  }

  async getDocuments(filters?: {
    applicationId?: string;
    facilityId?: string;
    inspectionId?: string;
  }): Promise<Document[]> {
    const conditions = [];
    
    if (filters?.applicationId) {
      conditions.push(eq(documents.applicationId, filters.applicationId));
    }
    if (filters?.facilityId) {
      conditions.push(eq(documents.facilityId, filters.facilityId));
    }
    if (filters?.inspectionId) {
      conditions.push(eq(documents.inspectionId, filters.inspectionId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    return await db.select().from(documents)
      .where(whereClause)
      .orderBy(desc(documents.createdAt));
  }

  async getDocument(id: string): Promise<Document | undefined> {
    const [document] = await db.select().from(documents).where(eq(documents.id, id));
    return document;
  }

  async deleteDocument(id: string): Promise<void> {
    await db.delete(documents).where(eq(documents.id, id));
  }

  // Payment operations
  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [newPayment] = await db.insert(payments).values(payment).returning();
    return newPayment;
  }

  async getPayments(applicationId?: string): Promise<Payment[]> {
    if (applicationId) {
      return await db.select().from(payments)
        .where(eq(payments.applicationId, applicationId))
        .orderBy(desc(payments.createdAt));
    }
    return await db.select().from(payments).orderBy(desc(payments.createdAt));
  }

  async getPayment(id: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment;
  }

  async updatePayment(id: string, updates: Partial<InsertPayment>): Promise<Payment> {
    const [payment] = await db
      .update(payments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(payments.id, id))
      .returning();
    return payment;
  }

  // Dashboard statistics
  async getDashboardStats(userId?: string, role?: string): Promise<{
    totalApplications: number;
    pendingReviews: number;
    certificatesIssued: number;
    revenue: number;
  }> {
    let applicationConditions: any[] = [];
    let certificateConditions: any[] = [];
    
    if (role === 'customer' && userId) {
      applicationConditions.push(eq(applications.applicantId, userId));
    }

    const applicationWhere = applicationConditions.length > 0 ? and(...applicationConditions) : undefined;
    const certificateWhere = certificateConditions.length > 0 ? and(...certificateConditions) : undefined;

    const [totalApps, pendingApps, totalCerts, totalRevenue] = await Promise.all([
      db.select({ count: count() }).from(applications).where(applicationWhere),
      db.select({ count: count() }).from(applications)
        .where(and(
          ...applicationConditions,
          or(
            eq(applications.status, 'submitted'),
            eq(applications.status, 'under_review'),
            eq(applications.status, 'pending_inspection')
          )
        )),
      db.select({ count: count() }).from(certificates)
        .where(and(certificateWhere, eq(certificates.isActive, true))),
      db.select({ sum: sum(payments.amount) }).from(payments)
        .where(eq(payments.status, 'completed'))
    ]);

    return {
      totalApplications: totalApps[0].count,
      pendingReviews: pendingApps[0].count,
      certificatesIssued: totalCerts[0].count,
      revenue: Number(totalRevenue[0].sum) || 0,
    };
  }

  // PRA Analysis operations
  async createPraAnalysis(praAnalysis: InsertPraAnalysis): Promise<PraAnalysis> {
    const [newPraAnalysis] = await db.insert(praAnalyses).values(praAnalysis).returning();
    return newPraAnalysis;
  }

  async getPraAnalyses(filters?: {
    applicationId?: string;
    status?: string;
    assignedAnalyst?: string;
    priority?: string; // riskAssessmentLevel
    search?: string; // search across pest concerns, conclusions, recommendations
    limit?: number;
    offset?: number;
  }): Promise<{ analyses: PraAnalysis[]; total: number }> {
    const conditions = [];
    
    if (filters?.applicationId) {
      conditions.push(eq(praAnalyses.applicationId, filters.applicationId));
    }
    if (filters?.status) {
      conditions.push(eq(praAnalyses.status, filters.status as any));
    }
    if (filters?.assignedAnalyst) {
      conditions.push(eq(praAnalyses.assignedAnalyst, filters.assignedAnalyst));
    }
    if (filters?.priority) {
      conditions.push(eq(praAnalyses.riskAssessmentLevel, filters.priority));
    }
    if (filters?.search) {
      // Search across conclusions, recommendations, and related application data
      const searchPattern = `%${filters.search}%`;
      conditions.push(
        or(
          ilike(praAnalyses.conclusions, searchPattern),
          ilike(praAnalyses.recommendations, searchPattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [analysesData, totalData] = await Promise.all([
      db.select().from(praAnalyses)
        .where(whereClause)
        .orderBy(desc(praAnalyses.createdAt))
        .limit(filters?.limit || 50)
        .offset(filters?.offset || 0),
      db.select({ count: count() }).from(praAnalyses).where(whereClause)
    ]);

    return {
      analyses: analysesData,
      total: totalData[0].count
    };
  }

  async getPraAnalysis(id: string): Promise<PraAnalysis | undefined> {
    const [praAnalysis] = await db.select().from(praAnalyses).where(eq(praAnalyses.id, id));
    return praAnalysis;
  }

  async updatePraAnalysis(id: string, updates: Partial<InsertPraAnalysis>): Promise<PraAnalysis> {
    const [praAnalysis] = await db
      .update(praAnalyses)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(praAnalyses.id, id))
      .returning();
    return praAnalysis;
  }

  // Laboratory test operations
  async createLaboratoryTest(test: InsertLaboratoryTest): Promise<LaboratoryTest> {
    const [newTest] = await db.insert(laboratoryTests).values(test).returning();
    return newTest;
  }

  async getLaboratoryTests(praAnalysisId?: string): Promise<LaboratoryTest[]> {
    if (praAnalysisId) {
      return await db.select().from(laboratoryTests)
        .where(eq(laboratoryTests.praAnalysisId, praAnalysisId))
        .orderBy(desc(laboratoryTests.createdAt));
    }
    return await db.select().from(laboratoryTests).orderBy(desc(laboratoryTests.createdAt));
  }

  async getLaboratoryTest(id: string): Promise<LaboratoryTest | undefined> {
    const [test] = await db.select().from(laboratoryTests).where(eq(laboratoryTests.id, id));
    return test;
  }

  async updateLaboratoryTest(id: string, updates: Partial<InsertLaboratoryTest>): Promise<LaboratoryTest> {
    const [test] = await db
      .update(laboratoryTests)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(laboratoryTests.id, id))
      .returning();
    return test;
  }

  // Sample operations
  async createSample(sample: InsertSample): Promise<Sample> {
    // Generate unique sample number
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const prefix = 'SMP';
    
    const countResult = await db.select({ count: count() }).from(samples)
      .where(ilike(samples.sampleNumber, `${prefix}-${year}${month}-%`));
    
    const sampleNumber = `${prefix}-${year}${month}-${String(countResult[0].count + 1).padStart(4, '0')}`;

    const [newSample] = await db.insert(samples).values({
      ...sample,
      sampleNumber,
    }).returning();
    return newSample;
  }

  async getSamples(filters?: {
    praAnalysisId?: string;
    laboratoryTestId?: string;
    status?: string;
  }): Promise<Sample[]> {
    const conditions = [];
    
    if (filters?.praAnalysisId) {
      conditions.push(eq(samples.praAnalysisId, filters.praAnalysisId));
    }
    if (filters?.laboratoryTestId) {
      conditions.push(eq(samples.laboratoryTestId, filters.laboratoryTestId));
    }
    if (filters?.status) {
      conditions.push(eq(samples.status, filters.status as any));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    return await db.select().from(samples)
      .where(whereClause)
      .orderBy(desc(samples.collectionDate));
  }

  async getSample(id: string): Promise<Sample | undefined> {
    const [sample] = await db.select().from(samples).where(eq(samples.id, id));
    return sample;
  }

  async updateSample(id: string, updates: Partial<InsertSample>): Promise<Sample> {
    const [sample] = await db
      .update(samples)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(samples.id, id))
      .returning();
    return sample;
  }

  // Literature review operations
  async createPraLiteratureReview(review: InsertPraLiteratureReview): Promise<PraLiteratureReview> {
    const [newReview] = await db.insert(praLiteratureReviews).values(review).returning();
    return newReview;
  }

  async getPraLiteratureReviews(praAnalysisId: string): Promise<PraLiteratureReview[]> {
    return await db.select().from(praLiteratureReviews)
      .where(eq(praLiteratureReviews.praAnalysisId, praAnalysisId))
      .orderBy(desc(praLiteratureReviews.createdAt));
  }

  async getPraLiteratureReview(id: string): Promise<PraLiteratureReview | undefined> {
    const [review] = await db.select().from(praLiteratureReviews).where(eq(praLiteratureReviews.id, id));
    return review;
  }

  async deletePraLiteratureReview(id: string): Promise<void> {
    await db.delete(praLiteratureReviews).where(eq(praLiteratureReviews.id, id));
  }

  // Risk assessment operations
  async createPraRiskAssessment(assessment: InsertPraRiskAssessment): Promise<PraRiskAssessment> {
    const [newAssessment] = await db.insert(praRiskAssessments).values(assessment).returning();
    return newAssessment;
  }

  async getPraRiskAssessments(praAnalysisId: string): Promise<PraRiskAssessment[]> {
    return await db.select().from(praRiskAssessments)
      .where(eq(praRiskAssessments.praAnalysisId, praAnalysisId))
      .orderBy(desc(praRiskAssessments.createdAt));
  }

  async getPraRiskAssessment(id: string): Promise<PraRiskAssessment | undefined> {
    const [assessment] = await db.select().from(praRiskAssessments).where(eq(praRiskAssessments.id, id));
    return assessment;
  }

  async updatePraRiskAssessment(id: string, updates: Partial<InsertPraRiskAssessment>): Promise<PraRiskAssessment> {
    const [assessment] = await db
      .update(praRiskAssessments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(praRiskAssessments.id, id))
      .returning();
    return assessment;
  }

  async deletePraRiskAssessment(id: string): Promise<void> {
    await db.delete(praRiskAssessments).where(eq(praRiskAssessments.id, id));
  }
}

export const storage = new DatabaseStorage();
