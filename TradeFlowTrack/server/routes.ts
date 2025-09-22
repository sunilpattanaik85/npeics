import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import {
  ObjectStorageService,
  ObjectNotFoundError,
  objectStorageClient,
} from "./objectStorage";
import { ObjectPermission } from "./objectAcl";
import { 
  insertApplicationSchema, 
  insertFacilitySchema, 
  insertCommoditySchema, 
  insertInspectionSchema, 
  insertDocumentSchema,
  insertPraAnalysisSchema,
  insertLaboratoryTestSchema,
  insertSampleSchema,
  insertPraLiteratureReviewSchema,
  insertPraRiskAssessmentSchema
} from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import { nanoid } from "nanoid";
import mimeTypes from "mime-types";
import puppeteer from "puppeteer";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow common document types
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/gif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // User management routes (admin only)
  app.get('/api/users', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const currentUser = await storage.getUser(userId);
      
      // Only admins can list all users
      if (currentUser?.role !== 'admin') {
        return res.status(403).json({ message: "Admin access required" });
      }

      const users = await storage.getUsers();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  const updateUserRoleSchema = z.object({
    role: z.enum(['customer', 'agent', 'nppo_official', 'admin'])
  });

  app.put('/api/users/:id/role', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const currentUser = await storage.getUser(userId);
      
      // Only admins can update user roles
      if (currentUser?.role !== 'admin') {
        return res.status(403).json({ message: "Admin access required" });
      }

      const targetUserId = req.params.id;
      const validatedData = updateUserRoleSchema.parse(req.body);

      // Prevent self-demotion (admin changing their own role)
      if (targetUserId === userId) {
        return res.status(403).json({ message: "Cannot change your own role" });
      }

      // Check if target user exists
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ message: "User not found" });
      }

      // Prevent removing the last admin
      if (targetUser.role === 'admin' && validatedData.role !== 'admin') {
        const allUsers = await storage.getUsers();
        const adminCount = allUsers.filter(u => u.role === 'admin').length;
        if (adminCount <= 1) {
          return res.status(403).json({ message: "Cannot demote the last administrator" });
        }
      }

      const updatedUser = await storage.updateUserRole(targetUserId, validatedData.role);
      console.log(`Admin ${currentUser.email} changed role of user ${targetUser.email} from ${targetUser.role} to ${validatedData.role}`);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating user role:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid role", errors: error.errors });
      }
      if ((error as Error).message === "User not found") {
        return res.status(404).json({ message: "User not found" });
      }
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  // Object Storage routes for document uploads
  app.get("/objects/:objectPath(*)", isAuthenticated, async (req: any, res) => {
    const userId = req.user?.claims?.sub;
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(
        req.path,
      );
      const canAccess = await objectStorageService.canAccessObjectEntity({
        objectFile,
        userId: userId,
        requestedPermission: ObjectPermission.READ,
      });
      if (!canAccess) {
        return res.sendStatus(401);
      }
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error checking object access:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  app.post("/api/objects/upload", isAuthenticated, async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({ error: "Failed to get upload URL" });
    }
  });

  app.put("/api/documents/finalize", isAuthenticated, async (req: any, res) => {
    if (!req.body.documentURL || !req.body.documentType) {
      return res.status(400).json({ error: "documentURL and documentType are required" });
    }

    const userId = req.user?.claims?.sub;
    const { documentURL, documentType, applicationId, facilityId, inspectionId, originalName, mimeType, fileSize } = req.body;

    try {
      const objectStorageService = new ObjectStorageService();
      const objectPath = await objectStorageService.trySetObjectEntityAclPolicy(
        documentURL,
        {
          owner: userId,
          visibility: "private", // Documents are private by default
        },
      );

      // Create document record in database
      const documentData = {
        applicationId: applicationId || null,
        facilityId: facilityId || null,
        inspectionId: inspectionId || null,
        fileName: objectPath,
        originalName: originalName || "uploaded_document",
        mimeType: mimeType || "application/octet-stream",
        fileSize: parseInt(fileSize) || 0,
        filePath: objectPath,
        uploadedBy: userId,
        documentType,
      };

      const validatedData = insertDocumentSchema.parse(documentData);
      const document = await storage.createDocument(validatedData);

      res.status(200).json({
        document,
        objectPath: objectPath,
      });
    } catch (error) {
      console.error("Error finalizing document upload:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Dashboard stats
  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const stats = await storage.getDashboardStats(userId, user?.role);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Commodities routes
  app.get("/api/commodities", isAuthenticated, async (req, res) => {
    try {
      const commodities = await storage.getCommodities();
      res.json(commodities);
    } catch (error) {
      console.error("Error fetching commodities:", error);
      res.status(500).json({ message: "Failed to fetch commodities" });
    }
  });

  app.post("/api/commodities", isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin' && user?.role !== 'nppo_official') {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertCommoditySchema.parse(req.body);
      const commodity = await storage.createCommodity(validatedData);
      res.status(201).json(commodity);
    } catch (error) {
      console.error("Error creating commodity:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create commodity" });
    }
  });

  // Facilities routes
  app.get("/api/facilities", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Customers can only see their own facilities
      const ownerId = user?.role === 'customer' ? userId : undefined;
      const facilities = await storage.getFacilities(ownerId);
      res.json(facilities);
    } catch (error) {
      console.error("Error fetching facilities:", error);
      res.status(500).json({ message: "Failed to fetch facilities" });
    }
  });

  app.post("/api/facilities", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertFacilitySchema.parse({
        ...req.body,
        ownerId: userId,
      });
      const facility = await storage.createFacility(validatedData);
      res.status(201).json(facility);
    } catch (error) {
      console.error("Error creating facility:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create facility" });
    }
  });

  app.put("/api/facilities/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const facility = await storage.getFacility(req.params.id);
      
      if (!facility) {
        return res.status(404).json({ message: "Facility not found" });
      }
      
      // Only owner or NPPO officials can update facilities
      if (facility.ownerId !== userId && user?.role !== 'nppo_official' && user?.role !== 'admin') {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertFacilitySchema.partial().parse(req.body);
      const updatedFacility = await storage.updateFacility(req.params.id, validatedData);
      res.json(updatedFacility);
    } catch (error) {
      console.error("Error updating facility:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update facility" });
    }
  });

  // Advanced search route
  app.get("/api/search", isAuthenticated, async (req: any, res) => {
    try {
      const {
        query,
        entityTypes,
        dateFrom,
        dateTo,
        status,
        type,
        country,
        sortBy,
        sortOrder,
        limit,
        offset
      } = req.query;

      const searchParams = {
        query: query as string,
        entityTypes: entityTypes ? (entityTypes as string).split(',') as any : undefined,
        filters: {
          dateFrom: dateFrom as string,
          dateTo: dateTo as string,
          status: status as string,
          type: type as string,
          country: country as string,
        },
        sortBy: sortBy as string,
        sortOrder: (sortOrder as 'asc' | 'desc') || 'desc',
        limit: limit ? parseInt(limit as string) : 20,
        offset: offset ? parseInt(offset as string) : 0,
      };

      // Remove undefined filter values
      Object.keys(searchParams.filters).forEach(key => {
        if (searchParams.filters[key as keyof typeof searchParams.filters] === undefined) {
          delete searchParams.filters[key as keyof typeof searchParams.filters];
        }
      });

      const results = await storage.advancedSearch(searchParams);
      res.json(results);
    } catch (error) {
      console.error("Error in advanced search:", error);
      res.status(500).json({ message: "Failed to perform search" });
    }
  });

  // Applications routes
  app.get("/api/applications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = {};
      
      // Role-based filtering
      if (user?.role === 'customer') {
        filters.applicantId = userId;
      }
      // Agents can see applications for customers they help (for now, all customers)
      // In production, this would be limited to assigned clients
      
      // Query parameters
      if (req.query.status) filters.status = req.query.status;
      if (req.query.type) filters.type = req.query.type;
      if (req.query.search) filters.search = req.query.search;
      if (req.query.dateFrom) filters.dateFrom = req.query.dateFrom;
      if (req.query.dateTo) filters.dateTo = req.query.dateTo;
      if (req.query.sortBy) filters.sortBy = req.query.sortBy;
      if (req.query.sortOrder) filters.sortOrder = req.query.sortOrder;
      if (req.query.limit) filters.limit = parseInt(req.query.limit);
      if (req.query.offset) filters.offset = parseInt(req.query.offset);

      const result = await storage.getApplications(filters);
      res.json(result);
    } catch (error) {
      console.error("Error fetching applications:", error);
      res.status(500).json({ message: "Failed to fetch applications" });
    }
  });

  // Recent applications endpoint for dashboard
  app.get("/api/applications/recent", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = {
        limit: 5,
        offset: 0
      };
      
      // Role-based filtering
      if (user?.role === 'customer') {
        filters.applicantId = userId;
      }
      // Agents and other roles can see all recent applications (for now)
      
      const result = await storage.getApplications(filters);
      res.json(result.applications);
    } catch (error) {
      console.error("Error fetching recent applications:", error);
      res.status(500).json({ message: "Failed to fetch recent applications" });
    }
  });

  // Application status overview endpoint for dashboard
  app.get("/api/applications/status-overview", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = {};
      
      // Role-based filtering
      if (user?.role === 'customer') {
        filters.applicantId = userId;
      }
      // Agents and other roles can see all applications (for now)
      
      const result = await storage.getApplications(filters);
      const applications = result.applications;
      const totalApplications = applications.length;
      
      // Count applications by status
      const statusCounts = applications.reduce((acc: Record<string, number>, app: any) => {
        acc[app.status] = (acc[app.status] || 0) + 1;
        return acc;
      }, {});
      
      // Calculate percentages and format response
      const statusOverview = Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count: count as number,
        percentage: totalApplications > 0 ? Math.round(((count as number) / totalApplications) * 100) : 0
      }));
      
      // Ensure all key statuses are represented, even with 0 counts
      const allStatuses = ['approved', 'under_review', 'pending_inspection', 'rejected', 'submitted', 'draft'];
      const completeOverview = allStatuses.map(status => {
        const existing = statusOverview.find(s => s.status === status);
        return existing || { status, count: 0, percentage: 0 };
      });
      
      res.json({
        totalApplications,
        statusOverview: completeOverview
      });
    } catch (error) {
      console.error("Error fetching application status overview:", error);
      res.status(500).json({ message: "Failed to fetch application status overview" });
    }
  });

  app.get("/api/applications/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const application = await storage.getApplication(req.params.id);
      
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      // Check permissions
      const canViewApplication = 
        user?.role === 'nppo_official' ||     // NPPO officials can view all
        user?.role === 'admin' ||             // Admins can view all
        user?.role === 'agent' ||             // Agents can help customers (view all for now)
        application.applicantId === userId;   // Customers can view own applications
      
      if (!canViewApplication) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      res.json(application);
    } catch (error) {
      console.error("Error fetching application:", error);
      res.status(500).json({ message: "Failed to fetch application" });
    }
  });

  app.post("/api/applications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertApplicationSchema.parse({
        ...req.body,
        applicantId: userId,
        status: 'draft',
      });
      const application = await storage.createApplication(validatedData);
      res.status(201).json(application);
    } catch (error) {
      console.error("Error creating application:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create application" });
    }
  });

  app.put("/api/applications/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const application = await storage.getApplication(req.params.id);
      
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      // Permission checks
      const canUpdate = 
        (user?.role === 'customer' && application.applicantId === userId && application.status === 'draft') ||
        (user?.role === 'nppo_official' || user?.role === 'admin');
      
      if (!canUpdate) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertApplicationSchema.partial().parse(req.body);
      const updatedApplication = await storage.updateApplication(req.params.id, validatedData);
      res.json(updatedApplication);
    } catch (error) {
      console.error("Error updating application:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update application" });
    }
  });

  // Submit application
  app.post("/api/applications/:id/submit", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const application = await storage.getApplication(req.params.id);
      
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      if (application.applicantId !== userId) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      if (application.status !== 'draft') {
        return res.status(400).json({ message: "Application already submitted" });
      }

      const updatedApplication = await storage.updateApplication(req.params.id, {
        status: 'submitted',
        submittedAt: new Date(),
      });
      
      res.json(updatedApplication);
    } catch (error) {
      console.error("Error submitting application:", error);
      res.status(500).json({ message: "Failed to submit application" });
    }
  });

  // Review application (NPPO officials only)
  app.post("/api/applications/:id/review", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const { status, rejectionReason } = req.body;
      
      if (!['approved', 'rejected', 'pending_inspection'].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const application = await storage.getApplication(req.params.id);
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }

      const updates: any = {
        status,
        reviewedAt: new Date(),
        reviewedBy: userId,
      };

      if (status === 'approved') {
        updates.approvedAt = new Date();
        updates.approvedBy = userId;
      } else if (status === 'rejected' && rejectionReason) {
        updates.rejectionReason = rejectionReason;
      }

      const updatedApplication = await storage.updateApplication(req.params.id, updates);
      res.json(updatedApplication);
    } catch (error) {
      console.error("Error reviewing application:", error);
      res.status(500).json({ message: "Failed to review application" });
    }
  });

  // Inspections routes
  app.get("/api/inspections", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = {};
      
      // Role-based filtering
      if (user?.role === 'nppo_official') {
        filters.inspectorId = userId;
      }
      
      if (req.query.applicationId) filters.applicationId = req.query.applicationId;
      if (req.query.status) filters.status = req.query.status;
      if (req.query.limit) filters.limit = parseInt(req.query.limit);
      if (req.query.offset) filters.offset = parseInt(req.query.offset);

      const result = await storage.getInspections(filters);
      res.json(result);
    } catch (error) {
      console.error("Error fetching inspections:", error);
      res.status(500).json({ message: "Failed to fetch inspections" });
    }
  });

  app.post("/api/inspections", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertInspectionSchema.parse({
        ...req.body,
        inspectorId: userId,
        scheduledDate: new Date(req.body.scheduledDate),
        actualDate: req.body.actualDate ? new Date(req.body.actualDate) : null,
      });
      
      const inspection = await storage.createInspection(validatedData);
      res.status(201).json(inspection);
    } catch (error) {
      console.error("Error creating inspection:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create inspection" });
    }
  });

  app.put("/api/inspections/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const inspection = await storage.getInspection(req.params.id);
      
      if (!inspection) {
        return res.status(404).json({ message: "Inspection not found" });
      }
      
      // Only inspector or admin can update
      if (inspection.inspectorId !== userId && user?.role !== 'admin') {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertInspectionSchema.partial().parse({
        ...req.body,
        scheduledDate: req.body.scheduledDate ? new Date(req.body.scheduledDate) : undefined,
        actualDate: req.body.actualDate ? new Date(req.body.actualDate) : undefined,
      });
      const updatedInspection = await storage.updateInspection(req.params.id, validatedData);
      res.json(updatedInspection);
    } catch (error) {
      console.error("Error updating inspection:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update inspection" });
    }
  });

  // Certificates routes
  app.get("/api/certificates", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const applicationId = req.query.applicationId as string;
      
      if (!applicationId) {
        return res.status(400).json({ message: "Application ID is required" });
      }
      
      // Fetch application to check permissions
      const application = await storage.getApplication(applicationId);
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      // Check permissions - only applicant, assigned inspector, agent, or admin can access certificates
      const canAccess = 
        application.applicantId === userId ||  // Application owner
        user?.role === 'nppo_official' ||      // NPPO officials can access for review/approval
        user?.role === 'admin' ||              // Admins can access all
        user?.role === 'agent';                // Agents can help customers access certificates
      
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const certificates = await storage.getCertificates(applicationId);
      res.json(certificates);
    } catch (error) {
      console.error("Error fetching certificates:", error);
      res.status(500).json({ message: "Failed to fetch certificates" });
    }
  });

  // Recent applications for dashboard
  app.get("/api/applications/recent", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = { limit: 5, offset: 0 };
      
      if (user?.role === 'customer') {
        filters.applicantId = userId;
      }

      const result = await storage.getApplications(filters);
      res.json(result.applications);
    } catch (error) {
      console.error("Error fetching recent applications:", error);
      res.status(500).json({ message: "Failed to fetch recent applications" });
    }
  });

  // Document routes
  app.get("/api/documents", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = {};
      
      // Apply query filters
      if (req.query.applicationId) filters.applicationId = req.query.applicationId;
      if (req.query.facilityId) filters.facilityId = req.query.facilityId;
      if (req.query.inspectionId) filters.inspectionId = req.query.inspectionId;
      
      // Check permissions for applicationId filter
      if (filters.applicationId) {
        const application = await storage.getApplication(filters.applicationId);
        if (!application) {
          return res.status(404).json({ message: "Application not found" });
        }
        
        // Only applicant, agents, officials, and admins can access application documents
        const canAccess = 
          application.applicantId === userId ||
          user?.role === 'agent' ||
          user?.role === 'nppo_official' ||
          user?.role === 'admin';
          
        if (!canAccess) {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      }
      
      // Check permissions for facilityId filter
      if (filters.facilityId) {
        const facility = await storage.getFacility(filters.facilityId);
        if (!facility) {
          return res.status(404).json({ message: "Facility not found" });
        }
        
        // Only facility owner, officials, and admins can access facility documents
        const canAccess = 
          facility.ownerId === userId ||
          user?.role === 'nppo_official' ||
          user?.role === 'admin';
          
        if (!canAccess) {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      }
      
      const documents = await storage.getDocuments(filters);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const document = await storage.getDocument(req.params.id);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Check permissions based on document associations
      let canAccess = document.uploadedBy === userId || user?.role === 'admin';
      
      if (document.applicationId) {
        const application = await storage.getApplication(document.applicationId);
        canAccess = canAccess || 
          application?.applicantId === userId ||
          user?.role === 'agent' ||
          user?.role === 'nppo_official';
      }
      
      if (document.facilityId) {
        const facility = await storage.getFacility(document.facilityId);
        canAccess = canAccess || 
          facility?.ownerId === userId ||
          user?.role === 'nppo_official';
      }
      
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      res.json(document);
    } catch (error) {
      console.error("Error fetching document:", error);
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });

  app.delete("/api/documents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const document = await storage.getDocument(req.params.id);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Only document uploader, officials, and admins can delete documents
      const canDelete = 
        document.uploadedBy === userId ||
        user?.role === 'nppo_official' ||
        user?.role === 'admin';
        
      if (!canDelete) {
        return res.status(403).json({ message: "Insufficient permissions to delete document" });
      }
      
      await storage.deleteDocument(req.params.id);
      res.json({ message: "Document deleted successfully" });
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // File upload endpoint
  app.post("/api/documents", isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      // Validate required fields
      const { applicationId, facilityId, inspectionId, documentType } = req.body;
      
      if (!documentType) {
        return res.status(400).json({ message: "Document type is required" });
      }
      
      // Check that at least one relationship ID is provided
      if (!applicationId && !facilityId && !inspectionId) {
        return res.status(400).json({ message: "Document must be associated with an application, facility, or inspection" });
      }
      
      // Verify permissions based on associations
      if (applicationId) {
        const application = await storage.getApplication(applicationId);
        if (!application) {
          return res.status(404).json({ message: "Application not found" });
        }
        
        // Only applicant, agents, officials, and admins can upload to applications
        const canUpload = 
          application.applicantId === userId ||
          req.user.role === 'agent' ||
          req.user.role === 'nppo_official' ||
          req.user.role === 'admin';
          
        if (!canUpload) {
          return res.status(403).json({ message: "Insufficient permissions to upload to this application" });
        }
      }
      
      if (facilityId) {
        const facility = await storage.getFacility(facilityId);
        if (!facility) {
          return res.status(404).json({ message: "Facility not found" });
        }
        
        // Only facility owner, officials, and admins can upload to facilities
        const canUpload = 
          facility.ownerId === userId ||
          req.user.role === 'nppo_official' ||
          req.user.role === 'admin';
          
        if (!canUpload) {
          return res.status(403).json({ message: "Insufficient permissions to upload to this facility" });
        }
      }
      
      // Generate unique filename for backwards compatibility
      const fileName = `${nanoid()}.pdf`;
      const filePath = `/objects/uploads/${fileName}`;
      
      // This endpoint is temporarily disabled - documents should be uploaded using the new object storage system
      // Users should use /api/objects/upload to get a presigned URL and upload directly
      return res.status(400).json({ message: "Document upload temporarily unavailable. Please use the new upload system." });
      
      // Create document record
      const documentData = {
        applicationId: applicationId || null,
        facilityId: facilityId || null,
        inspectionId: inspectionId || null,
        fileName,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        filePath: filePath,
        uploadedBy: userId,
        documentType,
      };
      
      const validatedData = insertDocumentSchema.parse(documentData);
      const document = await storage.createDocument(validatedData);
      
      res.status(201).json(document);
    } catch (error) {
      console.error("Error uploading document:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to upload document" });
    }
  });

  // File download endpoint
  app.get("/api/documents/:id/download", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const document = await storage.getDocument(req.params.id);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Check permissions (same as GET document endpoint)
      let canAccess = document.uploadedBy === userId || user?.role === 'admin';
      
      if (document.applicationId) {
        const application = await storage.getApplication(document.applicationId);
        canAccess = canAccess || 
          application?.applicantId === userId ||
          user?.role === 'agent' ||
          user?.role === 'nppo_official';
      }
      
      if (document.facilityId) {
        const facility = await storage.getFacility(document.facilityId);
        canAccess = canAccess || 
          facility?.ownerId === userId ||
          user?.role === 'nppo_official';
      }
      
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      // Check if file exists
      try {
        await fs.access(document.filePath);
      } catch {
        return res.status(404).json({ message: "File not found on disk" });
      }
      
      // Set headers for file download
      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${document.originalName}"`);
      res.setHeader('Content-Length', document.fileSize);
      
      // Stream file to response
      const fileBuffer = await fs.readFile(document.filePath);
      res.send(fileBuffer);
    } catch (error) {
      console.error("Error downloading document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // Certificate generation endpoint
  app.post("/api/certificates", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Only NPPO officials and admins can generate certificates
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        return res.status(403).json({ message: "Only NPPO officials can generate certificates" });
      }
      
      const { applicationId, type, expiryDays = 365 } = req.body;
      
      if (!applicationId || !type) {
        return res.status(400).json({ message: "Application ID and certificate type are required" });
      }
      
      // Get application details
      const application = await storage.getApplication(applicationId);
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      // Check if application is approved
      if (application.status !== 'approved') {
        return res.status(400).json({ message: "Only approved applications can have certificates issued" });
      }
      
      // Check if certificate already exists for this application
      const existingCertificates = await storage.getCertificates(applicationId);
      if (existingCertificates.some(cert => cert.type === type && cert.isActive)) {
        return res.status(400).json({ message: "Active certificate of this type already exists for this application" });
      }
      
      // Get related data for certificate
      const applicant = await storage.getUser(application.applicantId);
      const commodity = await storage.getCommodity(application.commodityId);
      const facility = application.facilityId ? await storage.getFacility(application.facilityId) : null;
      
      const issuedDate = new Date();
      const expiryDate = new Date();
      expiryDate.setDate(issuedDate.getDate() + expiryDays);
      
      // Create certificate record first (with atomic number generation)
      const certificateData = {
        applicationId,
        type,
        issuedDate,
        expiryDate,
        issuedBy: userId,
        pdfPath: '', // Will be updated after PDF generation
      };
      
      const certificate = await storage.createCertificate(certificateData);
      
      // Generate PDF using the certificate number
      try {
        const browser = await puppeteer.launch({
          headless: true,
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu'
          ],
          executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser'
        });
        const page = await browser.newPage();
        
        // Create certificate HTML content
        const certificateHtml = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <title>Certificate ${certificate.certificateNumber}</title>
            <style>
              body {
                font-family: 'Times New Roman', serif;
                margin: 40px;
                line-height: 1.6;
                color: #333;
              }
              .header {
                text-align: center;
                border-bottom: 3px solid #2563eb;
                padding-bottom: 20px;
                margin-bottom: 30px;
              }
              .title {
                font-size: 24px;
                font-weight: bold;
                color: #2563eb;
                margin-bottom: 10px;
              }
              .certificate-number {
                font-size: 16px;
                font-weight: bold;
                margin-bottom: 20px;
              }
              .content {
                margin-bottom: 30px;
              }
              .field {
                margin-bottom: 12px;
              }
              .field-label {
                font-weight: bold;
                display: inline-block;
                width: 150px;
              }
              .signature {
                margin-top: 40px;
                text-align: right;
              }
              .footer {
                margin-top: 40px;
                border-top: 1px solid #ccc;
                padding-top: 20px;
                font-size: 12px;
                color: #666;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title">NATIONAL PLANT PROTECTION ORGANIZATION</div>
              <div class="title">${type.toUpperCase().replace('_', ' ')}</div>
              <div class="certificate-number">Certificate No: ${certificate.certificateNumber}</div>
            </div>
            
            <div class="content">
              <div class="field">
                <span class="field-label">Applicant:</span>
                ${applicant?.firstName} ${applicant?.lastName} (${applicant?.organizationName || 'Individual'})
              </div>
              
              <div class="field">
                <span class="field-label">Commodity:</span>
                ${commodity?.name} (${commodity?.scientificName || 'N/A'})
              </div>
              
              <div class="field">
                <span class="field-label">Quantity:</span>
                ${application.quantity} ${application.unit}
              </div>
              
              ${application.destinationCountry ? `
              <div class="field">
                <span class="field-label">Destination:</span>
                ${application.destinationCountry}
              </div>
              ` : ''}
              
              ${application.originCountry ? `
              <div class="field">
                <span class="field-label">Origin:</span>
                ${application.originCountry}
              </div>
              ` : ''}
              
              ${facility ? `
              <div class="field">
                <span class="field-label">Facility:</span>
                ${facility.name} - ${facility.address}
              </div>
              ` : ''}
              
              <div class="field">
                <span class="field-label">Issue Date:</span>
                ${issuedDate.toLocaleDateString()}
              </div>
              
              <div class="field">
                <span class="field-label">Expiry Date:</span>
                ${expiryDate.toLocaleDateString()}
              </div>
            </div>
            
            <div class="content">
              <p>This certificate confirms that the above-mentioned commodity has been inspected and found to be free from quarantine pests and conforms to the current phytosanitary regulations of the importing country.</p>
            </div>
            
            <div class="signature">
              <div style="margin-bottom: 40px;">
                <div>_________________________</div>
                <div>${user?.firstName} ${user?.lastName}</div>
                <div>Authorized Officer</div>
                <div>NPPO Official</div>
              </div>
            </div>
            
            <div class="footer">
              <div>This certificate is valid for ${expiryDays} days from the date of issue.</div>
              <div>Certificate generated on ${new Date().toLocaleString()}</div>
            </div>
          </body>
          </html>
        `;
        
        await page.setContent(certificateHtml, { waitUntil: 'networkidle0' });
        
        // Generate PDF
        const pdfBuffer = await page.pdf({
          format: 'A4',
          printBackground: true,
          margin: {
            top: '20mm',
            right: '20mm',
            bottom: '20mm',
            left: '20mm'
          }
        });
        
        await browser.close();
        
        // Save PDF to object storage
        const pdfFileName = `${certificate.certificateNumber}.pdf`;
        const privateDir = process.env.PRIVATE_OBJECT_DIR || '';
        const objectPath = `${privateDir}/certificates/${pdfFileName}`;
        
        // Parse the path to get bucket and object name
        const pathParts = objectPath.split('/');
        const bucketName = pathParts[1]; // Skip the initial empty string from leading slash
        const objectName = pathParts.slice(2).join('/');
        
        // Upload to Google Cloud Storage
        const bucket = objectStorageClient.bucket(bucketName);
        const file = bucket.file(objectName);
        await file.save(pdfBuffer, {
          metadata: {
            contentType: 'application/pdf'
          }
        });
        
        // Update certificate with PDF path (object storage path)
        const updatedCertificate = await storage.updateCertificate(certificate.id, { pdfPath: objectPath });
        
        res.status(201).json(updatedCertificate);
      } catch (pdfError) {
        console.error("Error generating PDF:", pdfError);
        // Clean up certificate record if PDF generation failed
        await storage.updateCertificate(certificate.id, { isActive: false });
        res.status(500).json({ message: "Failed to generate certificate PDF" });
      }
    } catch (error) {
      console.error("Error creating certificate:", error);
      res.status(500).json({ message: "Failed to create certificate" });
    }
  });

  // Certificate download endpoint
  app.get("/api/certificates/:id/download", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const certificate = await storage.getCertificate(req.params.id);
      
      if (!certificate) {
        return res.status(404).json({ message: "Certificate not found" });
      }
      
      // Check permissions - similar to application access
      const application = await storage.getApplication(certificate.applicationId);
      if (!application) {
        return res.status(404).json({ message: "Associated application not found" });
      }
      
      const canAccess = 
        application.applicantId === userId ||
        user?.role === 'agent' ||
        user?.role === 'nppo_official' ||
        user?.role === 'admin';
        
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions to download certificate" });
      }
      
      if (!certificate.pdfPath) {
        return res.status(404).json({ message: "Certificate PDF not available" });
      }
      
      // Download from object storage
      const pathParts = certificate.pdfPath.split('/');
      const bucketName = pathParts[1]; // Skip the initial empty string from leading slash
      const objectName = pathParts.slice(2).join('/');
      
      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      
      // Check if file exists
      const [exists] = await file.exists();
      if (!exists) {
        return res.status(404).json({ message: "Certificate file not found in storage" });
      }
      
      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${certificate.certificateNumber}.pdf"`);
      
      // Stream file to response
      const stream = file.createReadStream();
      stream.pipe(res);
    } catch (error) {
      console.error("Error downloading certificate:", error);
      res.status(500).json({ message: "Failed to download certificate" });
    }
  });

  // PRA Analysis routes
  app.get("/api/pra-analyses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const filters: any = {};
      
      // Role-based filtering
      if (user?.role === 'customer') {
        // Customers can only see PRA analyses for their applications
        filters.applicantId = userId;
      } else if (user?.role === 'agent') {
        // Agents can only see analyses where they are the assigned analyst
        filters.assignedAnalyst = userId;
      }
      // NPPO officials and admins can see all analyses (no additional filtering)
      
      // Query parameters
      if (req.query.applicationId) filters.applicationId = req.query.applicationId;
      if (req.query.status) filters.status = req.query.status;
      if (req.query.assignedAnalyst) filters.assignedAnalyst = req.query.assignedAnalyst;
      if (req.query.priority) filters.priority = req.query.priority;
      if (req.query.search) filters.search = req.query.search;
      if (req.query.limit) filters.limit = parseInt(req.query.limit);
      if (req.query.offset) filters.offset = parseInt(req.query.offset);

      const result = await storage.getPraAnalyses(filters);
      res.json(result);
    } catch (error) {
      console.error("Error fetching PRA analyses:", error);
      res.status(500).json({ message: "Failed to fetch PRA analyses" });
    }
  });

  app.post("/api/pra-analyses", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      // Only NPPO officials and admins can create PRA analyses
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        return res.status(403).json({ message: "Only NPPO officials can create PRA analyses" });
      }

      const validatedData = insertPraAnalysisSchema.parse({
        ...req.body,
        requestedBy: userId,
      });
      
      const praAnalysis = await storage.createPraAnalysis(validatedData);
      res.status(201).json(praAnalysis);
    } catch (error) {
      console.error("Error creating PRA analysis:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create PRA analysis" });
    }
  });

  app.get("/api/pra-analyses/:id", isAuthenticated, async (req: any, res) => {
    try {
      const praAnalysis = await storage.getPraAnalysis(req.params.id);
      if (!praAnalysis) {
        return res.status(404).json({ message: "PRA analysis not found" });
      }

      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Check permissions
      const canAccess = 
        praAnalysis.requestedBy === userId ||
        praAnalysis.assignedAnalyst === userId ||
        user?.role === 'nppo_official' ||
        user?.role === 'admin';
        
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      res.json(praAnalysis);
    } catch (error) {
      console.error("Error fetching PRA analysis:", error);
      res.status(500).json({ message: "Failed to fetch PRA analysis" });
    }
  });

  app.put("/api/pra-analyses/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const praAnalysis = await storage.getPraAnalysis(req.params.id);
      
      if (!praAnalysis) {
        return res.status(404).json({ message: "PRA analysis not found" });
      }
      
      // Check permissions
      const canUpdate = 
        praAnalysis.assignedAnalyst === userId ||
        user?.role === 'nppo_official' ||
        user?.role === 'admin';
        
      if (!canUpdate) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertPraAnalysisSchema.partial().parse(req.body);
      const updatedPraAnalysis = await storage.updatePraAnalysis(req.params.id, validatedData);
      res.json(updatedPraAnalysis);
    } catch (error) {
      console.error("Error updating PRA analysis:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update PRA analysis" });
    }
  });

  // Laboratory tests routes
  app.get("/api/laboratory-tests", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const praAnalysisId = req.query.praAnalysisId as string;
      
      // Check permissions for the PRA analysis first
      if (praAnalysisId) {
        const praAnalysis = await storage.getPraAnalysis(praAnalysisId);
        if (!praAnalysis) {
          return res.status(404).json({ message: "PRA analysis not found" });
        }
        
        // Check if user can access this PRA analysis
        const canAccess = 
          user?.role === 'nppo_official' ||
          user?.role === 'admin' ||
          praAnalysis.assignedAnalyst === userId ||
          praAnalysis.requestedBy === userId ||
          (user?.role === 'customer' && praAnalysis.applicationId === userId);
          
        if (!canAccess) {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        // If no praAnalysisId specified, only NPPO officials and admins can see all tests
        return res.status(403).json({ message: "PRA Analysis ID is required" });
      }
      
      const tests = await storage.getLaboratoryTests(praAnalysisId);
      res.json(tests);
    } catch (error) {
      console.error("Error fetching laboratory tests:", error);
      res.status(500).json({ message: "Failed to fetch laboratory tests" });
    }
  });

  app.post("/api/laboratory-tests", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Only NPPO officials and admins can create lab tests
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        return res.status(403).json({ message: "Only NPPO officials can create laboratory tests" });
      }

      const validatedData = insertLaboratoryTestSchema.parse(req.body);
      const test = await storage.createLaboratoryTest(validatedData);
      res.status(201).json(test);
    } catch (error) {
      console.error("Error creating laboratory test:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create laboratory test" });
    }
  });

  app.put("/api/laboratory-tests/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const test = await storage.getLaboratoryTest(req.params.id);
      
      if (!test) {
        return res.status(404).json({ message: "Laboratory test not found" });
      }
      
      // Check permissions
      const canUpdate = 
        test.assignedTechnician === userId ||
        user?.role === 'nppo_official' ||
        user?.role === 'admin';
        
      if (!canUpdate) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertLaboratoryTestSchema.partial().parse(req.body);
      const updatedTest = await storage.updateLaboratoryTest(req.params.id, validatedData);
      res.json(updatedTest);
    } catch (error) {
      console.error("Error updating laboratory test:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update laboratory test" });
    }
  });

  // Samples routes
  app.get("/api/samples", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const praAnalysisId = req.query.praAnalysisId as string;
      
      // Check permissions for the PRA analysis first
      if (praAnalysisId) {
        const praAnalysis = await storage.getPraAnalysis(praAnalysisId);
        if (!praAnalysis) {
          return res.status(404).json({ message: "PRA analysis not found" });
        }
        
        // Check if user can access this PRA analysis
        const canAccess = 
          user?.role === 'nppo_official' ||
          user?.role === 'admin' ||
          praAnalysis.assignedAnalyst === userId ||
          praAnalysis.requestedBy === userId ||
          (user?.role === 'customer' && praAnalysis.applicationId === userId);
          
        if (!canAccess) {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        // If no praAnalysisId specified, only NPPO officials and admins can see all samples
        return res.status(403).json({ message: "PRA Analysis ID is required" });
      }
      
      const filters = {
        praAnalysisId: req.query.praAnalysisId as string,
        laboratoryTestId: req.query.laboratoryTestId as string,
        status: req.query.status as string,
      };
      
      const samples = await storage.getSamples(filters);
      res.json(samples);
    } catch (error) {
      console.error("Error fetching samples:", error);
      res.status(500).json({ message: "Failed to fetch samples" });
    }
  });

  app.post("/api/samples", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Only NPPO officials, admins, and assigned analysts can create samples
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        // Check if user is assigned analyst for the related PRA
        if (req.body.praAnalysisId) {
          const praAnalysis = await storage.getPraAnalysis(req.body.praAnalysisId);
          if (!praAnalysis || praAnalysis.assignedAnalyst !== userId) {
            return res.status(403).json({ message: "Only NPPO officials and assigned analysts can create samples" });
          }
        } else {
          return res.status(403).json({ message: "Only NPPO officials can create samples" });
        }
      }
      
      const validatedData = insertSampleSchema.parse({
        ...req.body,
        collectedBy: userId,
      });
      
      const sample = await storage.createSample(validatedData);
      res.status(201).json(sample);
    } catch (error) {
      console.error("Error creating sample:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create sample" });
    }
  });

  app.put("/api/samples/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const sample = await storage.getSample(req.params.id);
      
      if (!sample) {
        return res.status(404).json({ message: "Sample not found" });
      }
      
      // Check permissions
      const canUpdate = 
        user?.role === 'nppo_official' ||
        user?.role === 'admin' ||
        sample.collectedBy === userId;
        
      // Also check if user is assigned analyst for related PRA
      if (!canUpdate && sample.praAnalysisId) {
        const praAnalysis = await storage.getPraAnalysis(sample.praAnalysisId);
        if (praAnalysis && praAnalysis.assignedAnalyst === userId) {
          // User is assigned analyst for this PRA
        } else {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else if (!canUpdate) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertSampleSchema.partial().parse(req.body);
      const updatedSample = await storage.updateSample(req.params.id, validatedData);
      res.json(updatedSample);
    } catch (error) {
      console.error("Error updating sample:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update sample" });
    }
  });

  // Literature reviews routes
  app.get("/api/pra-literature-reviews/:praAnalysisId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const praAnalysisId = req.params.praAnalysisId;
      
      // Check permissions for the PRA analysis first
      const praAnalysis = await storage.getPraAnalysis(praAnalysisId);
      if (!praAnalysis) {
        return res.status(404).json({ message: "PRA analysis not found" });
      }
      
      // Check if user can access this PRA analysis
      const canAccess = 
        user?.role === 'nppo_official' ||
        user?.role === 'admin' ||
        praAnalysis.assignedAnalyst === userId ||
        praAnalysis.requestedBy === userId ||
        (user?.role === 'customer' && praAnalysis.applicationId === userId);
        
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const reviews = await storage.getPraLiteratureReviews(praAnalysisId);
      res.json(reviews);
    } catch (error) {
      console.error("Error fetching literature reviews:", error);
      res.status(500).json({ message: "Failed to fetch literature reviews" });
    }
  });

  app.post("/api/pra-literature-reviews", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Only NPPO officials, admins, and assigned analysts can create literature reviews
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        // Check if user is assigned analyst for the related PRA
        if (req.body.praAnalysisId) {
          const praAnalysis = await storage.getPraAnalysis(req.body.praAnalysisId);
          if (!praAnalysis || praAnalysis.assignedAnalyst !== userId) {
            return res.status(403).json({ message: "Only NPPO officials and assigned analysts can create literature reviews" });
          }
        } else {
          return res.status(403).json({ message: "Only NPPO officials can create literature reviews" });
        }
      }
      
      const validatedData = insertPraLiteratureReviewSchema.parse({
        ...req.body,
        addedBy: userId,
      });
      
      const review = await storage.createPraLiteratureReview(validatedData);
      res.status(201).json(review);
    } catch (error) {
      console.error("Error creating literature review:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create literature review" });
    }
  });

  app.delete("/api/pra-literature-reviews/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Get the literature review to check permissions
      const review = await storage.getPraLiteratureReview(req.params.id);
      if (!review) {
        return res.status(404).json({ message: "Literature review not found" });
      }
      
      // Check permissions
      const canDelete = 
        user?.role === 'nppo_official' ||
        user?.role === 'admin' ||
        review.addedBy === userId;
        
      // Also check if user is assigned analyst for related PRA
      if (!canDelete && review.praAnalysisId) {
        const praAnalysis = await storage.getPraAnalysis(review.praAnalysisId);
        if (praAnalysis && praAnalysis.assignedAnalyst === userId) {
          // User is assigned analyst for this PRA
        } else {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else if (!canDelete) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      await storage.deletePraLiteratureReview(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting literature review:", error);
      res.status(500).json({ message: "Failed to delete literature review" });
    }
  });

  // Risk assessments routes
  app.get("/api/pra-risk-assessments/:praAnalysisId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const praAnalysisId = req.params.praAnalysisId;
      
      // Check permissions for the PRA analysis first
      const praAnalysis = await storage.getPraAnalysis(praAnalysisId);
      if (!praAnalysis) {
        return res.status(404).json({ message: "PRA analysis not found" });
      }
      
      // Check if user can access this PRA analysis
      const canAccess = 
        user?.role === 'nppo_official' ||
        user?.role === 'admin' ||
        praAnalysis.assignedAnalyst === userId ||
        praAnalysis.requestedBy === userId ||
        (user?.role === 'customer' && praAnalysis.applicationId === userId);
        
      if (!canAccess) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const assessments = await storage.getPraRiskAssessments(praAnalysisId);
      res.json(assessments);
    } catch (error) {
      console.error("Error fetching risk assessments:", error);
      res.status(500).json({ message: "Failed to fetch risk assessments" });
    }
  });

  app.post("/api/pra-risk-assessments", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Only NPPO officials, admins, and assigned analysts can create risk assessments
      if (user?.role !== 'nppo_official' && user?.role !== 'admin') {
        // Check if user is assigned analyst for the related PRA
        if (req.body.praAnalysisId) {
          const praAnalysis = await storage.getPraAnalysis(req.body.praAnalysisId);
          if (!praAnalysis || praAnalysis.assignedAnalyst !== userId) {
            return res.status(403).json({ message: "Only NPPO officials and assigned analysts can create risk assessments" });
          }
        } else {
          return res.status(403).json({ message: "Only NPPO officials can create risk assessments" });
        }
      }
      
      const validatedData = insertPraRiskAssessmentSchema.parse({
        ...req.body,
        assessedBy: userId,
      });
      
      const assessment = await storage.createPraRiskAssessment(validatedData);
      res.status(201).json(assessment);
    } catch (error) {
      console.error("Error creating risk assessment:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create risk assessment" });
    }
  });

  app.put("/api/pra-risk-assessments/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      const assessment = await storage.getPraRiskAssessment(req.params.id);
      
      if (!assessment) {
        return res.status(404).json({ message: "Risk assessment not found" });
      }
      
      // Check permissions
      const canUpdate = 
        user?.role === 'nppo_official' ||
        user?.role === 'admin' ||
        assessment.assessedBy === userId;
        
      // Also check if user is assigned analyst for related PRA
      if (!canUpdate && assessment.praAnalysisId) {
        const praAnalysis = await storage.getPraAnalysis(assessment.praAnalysisId);
        if (praAnalysis && praAnalysis.assignedAnalyst === userId) {
          // User is assigned analyst for this PRA
        } else {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else if (!canUpdate) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const validatedData = insertPraRiskAssessmentSchema.partial().parse(req.body);
      const updatedAssessment = await storage.updatePraRiskAssessment(req.params.id, validatedData);
      res.json(updatedAssessment);
    } catch (error) {
      console.error("Error updating risk assessment:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update risk assessment" });
    }
  });

  app.delete("/api/pra-risk-assessments/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      // Get the risk assessment to check permissions
      const assessment = await storage.getPraRiskAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({ message: "Risk assessment not found" });
      }
      
      // Check permissions
      const canDelete = 
        user?.role === 'nppo_official' ||
        user?.role === 'admin' ||
        assessment.assessedBy === userId;
        
      // Also check if user is assigned analyst for related PRA
      if (!canDelete && assessment.praAnalysisId) {
        const praAnalysis = await storage.getPraAnalysis(assessment.praAnalysisId);
        if (praAnalysis && praAnalysis.assignedAnalyst === userId) {
          // User is assigned analyst for this PRA
        } else {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else if (!canDelete) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      await storage.deletePraRiskAssessment(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting risk assessment:", error);
      res.status(500).json({ message: "Failed to delete risk assessment" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
