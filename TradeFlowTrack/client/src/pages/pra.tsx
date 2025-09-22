import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Search, FileText, Microscope, BookOpen, Shield, Calendar, User, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { 
  insertPraAnalysisSchema,
  insertLaboratoryTestSchema,
  insertSampleSchema,
  insertPraLiteratureReviewSchema,
  insertPraRiskAssessmentSchema
} from "@shared/schema";

// Extend schemas with additional validations for frontend forms
const createPraAnalysisFormSchema = insertPraAnalysisSchema.extend({
  riskAssessmentLevel: z.enum(["low", "medium", "high", "critical"]).optional(),
});

const createLaboratoryTestFormSchema = insertLaboratoryTestSchema.extend({
  scheduledDate: z.string().min(1, "Scheduled date is required"),
});

const createSampleFormSchema = insertSampleSchema.extend({
  collectionDate: z.string().min(1, "Collection date is required"),
  description: z.string().min(1, "Description is required"),
});

const createLiteratureFormSchema = insertPraLiteratureReviewSchema.extend({
  publicationYear: z.number().min(1900).max(2030),
  relevanceScore: z.number().min(1).max(5).optional(),
});

const createRiskFormSchema = insertPraRiskAssessmentSchema.extend({
  description: z.string().min(1, "Description is required"),
});

export default function PRAPage() {
  const { toast } = useToast();
  const { user, isLoading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showLabTestDialog, setShowLabTestDialog] = useState(false);
  const [showSampleDialog, setShowSampleDialog] = useState(false);
  const [showLiteratureDialog, setShowLiteratureDialog] = useState(false);
  const [showRiskDialog, setShowRiskDialog] = useState(false);
  const [selectedPraId, setSelectedPraId] = useState<string>("");

  // Check if user can create PRA analyses (only NPPO officials and admins)
  const canCreatePRA = user?.role === 'nppo_official' || user?.role === 'admin';
  
  // Check if user can perform PRA actions (NPPO officials, admins, and agents can view/add supporting data)
  const canManagePRA = user?.role === 'nppo_official' || user?.role === 'admin' || user?.role === 'agent';

  // Fetch PRA analyses with server-side filtering and pagination
  const { data: praAnalyses = { analyses: [], total: 0 }, isLoading } = useQuery({
    queryKey: ["/api/pra-analyses", { 
      status: statusFilter, 
      priority: priorityFilter, 
      search: searchTerm,
      limit: pageSize,
      offset: (currentPage - 1) * pageSize
    }],
  });

  // Fetch applications for dropdown
  const { data: applications = { applications: [] } } = useQuery({
    queryKey: ["/api/applications"],
  });

  // Fetch commodities for dropdown
  const { data: commodities = [] } = useQuery({
    queryKey: ["/api/commodities"],
  });

  const createPraAnalysisForm = useForm({
    resolver: zodResolver(createPraAnalysisFormSchema),
    defaultValues: {
      applicationId: "",
      commodityId: "",
      riskAssessmentLevel: "medium",
      requestedBy: "", // will be set from userId
      assignedAnalyst: "",
      literatureReviewCompleted: false,
      fieldStudyRequired: false,
      labTestingRequired: false,
      peerReviewRequired: true,
    },
  });

  const createLabTestForm = useForm({
    resolver: zodResolver(createLaboratoryTestFormSchema),
    defaultValues: {
      praAnalysisId: "",
      testType: "",
      testDescription: "",
      assignedTechnician: "",
      labFacility: "",
      scheduledDate: "",
      methodology: "",
    },
  });

  const createSampleForm = useForm({
    resolver: zodResolver(createSampleFormSchema),
    defaultValues: {
      praAnalysisId: "",
      sampleNumber: "",
      sampleType: "",
      description: "",
      collectionLocation: "",
      collectionDate: "",
      storageConditions: "",
    },
  });

  const createLiteratureForm = useForm({
    resolver: zodResolver(createLiteratureFormSchema),
    defaultValues: {
      praAnalysisId: "",
      title: "",
      authors: "",
      publication: "",
      publicationYear: 2024,
      doi: "",
      url: "",
      summary: "",
      relevanceScore: 3,
      keyFindings: "",
    },
  });

  const createRiskForm = useForm({
    resolver: zodResolver(createRiskFormSchema),
    defaultValues: {
      praAnalysisId: "",
      riskCategory: "",
      description: "",
      likelihood: "medium",
      consequence: "moderate",
      riskRating: "medium",
      mitigationMeasures: "",
      uncertainties: "",
    },
  });

  const createPraAnalysisMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/pra-analyses", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pra-analyses"] });
      setShowCreateDialog(false);
      createPraAnalysisForm.reset();
      toast({ title: "PRA Analysis created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error creating PRA Analysis", description: error.message, variant: "destructive" });
    },
  });

  const createLabTestMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/laboratory-tests", data),
    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/laboratory-tests", variables.praAnalysisId] });
      queryClient.invalidateQueries({ queryKey: ["/api/pra-analyses"] });
      setShowLabTestDialog(false);
      createLabTestForm.reset();
      toast({ title: "Laboratory test created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error creating laboratory test", description: error.message, variant: "destructive" });
    },
  });

  const createSampleMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/samples", data),
    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/samples", variables.praAnalysisId] });
      queryClient.invalidateQueries({ queryKey: ["/api/pra-analyses"] });
      setShowSampleDialog(false);
      createSampleForm.reset();
      toast({ title: "Sample created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error creating sample", description: error.message, variant: "destructive" });
    },
  });

  const createLiteratureMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/pra-literature-reviews", data),
    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/pra-literature-reviews", variables.praAnalysisId] });
      queryClient.invalidateQueries({ queryKey: ["/api/pra-analyses"] });
      setShowLiteratureDialog(false);
      createLiteratureForm.reset();
      toast({ title: "Literature review added successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error adding literature review", description: error.message, variant: "destructive" });
    },
  });

  const createRiskMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/pra-risk-assessments", data),
    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/pra-risk-assessments", variables.praAnalysisId] });
      queryClient.invalidateQueries({ queryKey: ["/api/pra-analyses"] });
      setShowRiskDialog(false);
      createRiskForm.reset();
      toast({ title: "Risk assessment created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error creating risk assessment", description: error.message, variant: "destructive" });
    },
  });

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "pending": return "secondary";
      case "in_progress": return "default";
      case "completed": return "outline";
      case "on_hold": return "destructive";
      default: return "secondary";
    }
  };

  const getPriorityBadgeVariant = (priority: string) => {
    switch (priority) {
      case "urgent": return "destructive";
      case "high": return "destructive";
      case "medium": return "default";
      case "low": return "secondary";
      default: return "secondary";
    }
  };

  // Calculate pagination values
  const totalPages = Math.ceil((praAnalyses?.total || 0) / pageSize);
  const analyses = praAnalyses?.analyses || [];

  // Reset page to 1 when filters change
  const handleFilterChange = () => {
    setCurrentPage(1);
  };

  // Page navigation handlers
  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const goToPage = (page: number) => {
    setCurrentPage(page);
  };

  if (isLoading || authLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Show access denied for customers (they shouldn't reach this page based on navigation, but just in case)
  if (user?.role === 'customer') {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Access Denied</h3>
            <p className="text-gray-600 mb-4">
              You don't have permission to access PRA (Pest Risk Analysis) management. 
              Please contact your administrator if you need access.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Pest Risk Analysis (PRA)</h1>
          <p className="text-gray-600 mt-2">Manage scientific pest risk assessments and laboratory testing</p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button 
              disabled={!canCreatePRA}
              data-testid="button-create-pra"
              title={!canCreatePRA ? "Only NPPO officials and administrators can create PRA analyses" : ""}
            >
              <Plus className="h-4 w-4 mr-2" />
              New PRA Analysis
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New PRA Analysis</DialogTitle>
              <DialogDescription>
                Start a new pest risk analysis for comprehensive scientific evaluation
              </DialogDescription>
            </DialogHeader>
            <Form {...createPraAnalysisForm}>
              <form onSubmit={createPraAnalysisForm.handleSubmit((data) => createPraAnalysisMutation.mutate(data))} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={createPraAnalysisForm.control}
                    name="applicationId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Application</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-application">
                              <SelectValue placeholder="Select application" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(applications as any)?.applications?.map((app: any) => (
                              <SelectItem key={app.id} value={app.id}>
                                {app.applicationNumber} - {app.type}
                              </SelectItem>
                            )) || []}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createPraAnalysisForm.control}
                    name="commodityId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Commodity</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-commodity">
                              <SelectValue placeholder="Select commodity" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(commodities as any)?.map((commodity: any) => (
                              <SelectItem key={commodity.id} value={commodity.id}>
                                {commodity.name}
                              </SelectItem>
                            )) || []}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={createPraAnalysisForm.control}
                    name="riskAssessmentLevel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Risk Assessment Level</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-risk-level">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="critical">Critical</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createPraAnalysisForm.control}
                    name="assignedAnalyst"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assigned Analyst</FormLabel>
                        <FormControl>
                          <Input placeholder="Analyst user ID" {...field} data-testid="input-assigned-analyst" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={createPraAnalysisForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Additional notes or context" {...field} data-testid="textarea-notes" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createPraAnalysisMutation.isPending} data-testid="button-submit-pra">
                    {createPraAnalysisMutation.isPending ? "Creating..." : "Create PRA Analysis"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search and Filter Controls */}
      <div className="flex gap-4 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search by pest concern or application number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="input-search-pra"
          />
        </div>
        <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); handleFilterChange(); }}>
          <SelectTrigger className="w-48" data-testid="select-status-filter">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="requested">Requested</SelectItem>
            <SelectItem value="literature_review">Literature Review</SelectItem>
            <SelectItem value="lab_testing">Lab Testing</SelectItem>
            <SelectItem value="field_study">Field Study</SelectItem>
            <SelectItem value="risk_assessment">Risk Assessment</SelectItem>
            <SelectItem value="peer_review">Peer Review</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={(value) => { setPriorityFilter(value); handleFilterChange(); }}>
          <SelectTrigger className="w-48" data-testid="select-priority-filter">
            <SelectValue placeholder="Filter by priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* PRA Analyses List */}
      <div className="grid gap-4">
        {analyses.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Microscope className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No PRA Analyses Found</h3>
              <p className="text-gray-600 mb-4">Start your first pest risk analysis to begin scientific evaluation</p>
              <Button 
                onClick={() => setShowCreateDialog(true)} 
                disabled={!canCreatePRA}
                data-testid="button-create-first-pra"
                title={!canCreatePRA ? "Only NPPO officials and administrators can create PRA analyses" : ""}
              >
                <Plus className="h-4 w-4 mr-2" />
                Create First PRA Analysis
              </Button>
            </CardContent>
          </Card>
        ) : (
          analyses.map((analysis: any) => (
            <Card key={analysis.id} className="hover:shadow-md transition-shadow" data-testid={`card-pra-${analysis.id}`}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      PRA-{analysis.applicationNumber}
                    </CardTitle>
                    <CardDescription>{analysis.pestConcern}</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant={getStatusBadgeVariant(analysis.status)}>{analysis.status}</Badge>
                    <Badge variant={getPriorityBadgeVariant(analysis.priority)}>{analysis.priority}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <div className="text-gray-500">Origin Country</div>
                      <div className="font-medium">{analysis.originCountry}</div>
                    </div>
                    <div>
                      <div className="text-gray-500">Requested Date</div>
                      <div className="font-medium">{new Date(analysis.requestedDate).toLocaleDateString()}</div>
                    </div>
                    <div>
                      <div className="text-gray-500">Assigned Analyst</div>
                      <div className="font-medium">{analysis.assignedAnalyst || "Unassigned"}</div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => {
                        setSelectedPraId(analysis.id);
                        createLabTestForm.setValue("praAnalysisId", analysis.id);
                        setShowLabTestDialog(true);
                      }}
                      data-testid={`button-add-lab-test-${analysis.id}`}
                    >
                      <Microscope className="h-4 w-4 mr-1" />
                      Lab Test
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        setSelectedPraId(analysis.id);
                        createSampleForm.setValue("praAnalysisId", analysis.id);
                        setShowSampleDialog(true);
                      }}
                      data-testid={`button-add-sample-${analysis.id}`}
                    >
                      <Calendar className="h-4 w-4 mr-1" />
                      Sample
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        setSelectedPraId(analysis.id);
                        createLiteratureForm.setValue("praAnalysisId", analysis.id);
                        setShowLiteratureDialog(true);
                      }}
                      data-testid={`button-add-literature-${analysis.id}`}
                    >
                      <BookOpen className="h-4 w-4 mr-1" />
                      Literature
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        setSelectedPraId(analysis.id);
                        createRiskForm.setValue("praAnalysisId", analysis.id);
                        setShowRiskDialog(true);
                      }}
                      data-testid={`button-add-risk-${analysis.id}`}
                    >
                      <Shield className="h-4 w-4 mr-1" />
                      Risk Assessment
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600" data-testid="text-pagination-info">
            Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, praAnalyses?.total || 0)} of {praAnalyses?.total || 0} results
          </div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious 
                  onClick={goToPreviousPage}
                  className={currentPage <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  data-testid="button-previous-page"
                />
              </PaginationItem>
              
              {/* Show page numbers */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                
                return (
                  <PaginationItem key={pageNum}>
                    <PaginationLink 
                      onClick={() => goToPage(pageNum)}
                      isActive={pageNum === currentPage}
                      className="cursor-pointer"
                      data-testid={`button-page-${pageNum}`}
                    >
                      {pageNum}
                    </PaginationLink>
                  </PaginationItem>
                );
              })}
              
              <PaginationItem>
                <PaginationNext 
                  onClick={goToNextPage}
                  className={currentPage >= totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  data-testid="button-next-page"
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      {/* Laboratory Test Dialog */}
      <Dialog open={showLabTestDialog} onOpenChange={setShowLabTestDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Laboratory Test</DialogTitle>
          </DialogHeader>
          <Form {...createLabTestForm}>
            <form onSubmit={createLabTestForm.handleSubmit((data) => createLabTestMutation.mutate(data))} className="space-y-4">
              <FormField
                control={createLabTestForm.control}
                name="testType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Test Type</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., PCR Analysis, Morphological Identification" {...field} data-testid="input-test-type" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={createLabTestForm.control}
                  name="scheduledDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Scheduled Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-scheduled-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createLabTestForm.control}
                  name="expectedDuration"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duration (days)</FormLabel>
                      <FormControl>
                        <Input type="number" min="1" {...field} onChange={(e) => field.onChange(parseInt(e.target.value))} data-testid="input-duration" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={createLabTestForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Test requirements or special instructions" {...field} data-testid="textarea-test-notes" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setShowLabTestDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createLabTestMutation.isPending} data-testid="button-submit-lab-test">
                  {createLabTestMutation.isPending ? "Scheduling..." : "Schedule Test"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Sample Dialog */}
      <Dialog open={showSampleDialog} onOpenChange={setShowSampleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register Sample</DialogTitle>
          </DialogHeader>
          <Form {...createSampleForm}>
            <form onSubmit={createSampleForm.handleSubmit((data) => createSampleMutation.mutate(data))} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={createSampleForm.control}
                  name="sampleType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sample Type</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Leaf, Fruit, Seed" {...field} data-testid="input-sample-type" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createSampleForm.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 100g, 50 pieces" {...field} data-testid="input-sample-quantity" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={createSampleForm.control}
                name="collectionLocation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Collection Location</FormLabel>
                    <FormControl>
                      <Input placeholder="Farm, facility, or collection site" {...field} data-testid="input-collection-location" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createSampleForm.control}
                name="collectionDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Collection Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-collection-date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createSampleForm.control}
                name="storageConditions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Storage Conditions</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., -20°C, Room temperature" {...field} data-testid="input-storage-conditions" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setShowSampleDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createSampleMutation.isPending} data-testid="button-submit-sample">
                  {createSampleMutation.isPending ? "Registering..." : "Register Sample"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Literature Review Dialog */}
      <Dialog open={showLiteratureDialog} onOpenChange={setShowLiteratureDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Literature Review</DialogTitle>
          </DialogHeader>
          <Form {...createLiteratureForm}>
            <form onSubmit={createLiteratureForm.handleSubmit((data) => createLiteratureMutation.mutate(data))} className="space-y-4">
              <FormField
                control={createLiteratureForm.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Publication Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Title of the research paper or publication" {...field} data-testid="input-publication-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={createLiteratureForm.control}
                  name="authors"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Authors</FormLabel>
                      <FormControl>
                        <Input placeholder="Author names" {...field} data-testid="input-authors" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createLiteratureForm.control}
                  name="publicationYear"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Publication Year</FormLabel>
                      <FormControl>
                        <Input type="number" min="1900" max="2030" {...field} onChange={(e) => field.onChange(parseInt(e.target.value))} data-testid="input-publication-year" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={createLiteratureForm.control}
                  name="journal"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Journal</FormLabel>
                      <FormControl>
                        <Input placeholder="Journal name" {...field} data-testid="input-journal" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createLiteratureForm.control}
                  name="relevance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Relevance</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-relevance">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={createLiteratureForm.control}
                name="doi"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>DOI (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Digital Object Identifier" {...field} data-testid="input-doi" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createLiteratureForm.control}
                name="summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Summary</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Key findings and relevance to the PRA" {...field} data-testid="textarea-summary" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setShowLiteratureDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createLiteratureMutation.isPending} data-testid="button-submit-literature">
                  {createLiteratureMutation.isPending ? "Adding..." : "Add Literature Review"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Risk Assessment Dialog */}
      <Dialog open={showRiskDialog} onOpenChange={setShowRiskDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Risk Assessment</DialogTitle>
          </DialogHeader>
          <Form {...createRiskForm}>
            <form onSubmit={createRiskForm.handleSubmit((data) => createRiskMutation.mutate(data))} className="space-y-4">
              <FormField
                control={createRiskForm.control}
                name="riskCategory"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Risk Category</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Economic, Environmental, Health" {...field} data-testid="input-risk-category" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={createRiskForm.control}
                  name="likelihood"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Likelihood</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-likelihood">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="very_low">Very Low</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="very_high">Very High</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createRiskForm.control}
                  name="consequence"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Consequence</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-consequence">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="minimal">Minimal</SelectItem>
                          <SelectItem value="minor">Minor</SelectItem>
                          <SelectItem value="moderate">Moderate</SelectItem>
                          <SelectItem value="major">Major</SelectItem>
                          <SelectItem value="catastrophic">Catastrophic</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createRiskForm.control}
                  name="riskRating"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Risk Rating</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-risk-rating">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="negligible">Negligible</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="extreme">Extreme</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={createRiskForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Risk Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Detailed description of the identified risk" {...field} data-testid="textarea-risk-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createRiskForm.control}
                name="mitigationMeasures"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mitigation Measures</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Recommended measures to mitigate identified risks" {...field} data-testid="textarea-mitigation" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createRiskForm.control}
                name="uncertainties"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Uncertainties</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Known uncertainties and limitations in the assessment" {...field} data-testid="textarea-uncertainties" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setShowRiskDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createRiskMutation.isPending} data-testid="button-submit-risk">
                  {createRiskMutation.isPending ? "Creating..." : "Create Assessment"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}