import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ApplicationsTableProps {
  type?: string;
  title?: string;
  onViewApplication?: (application: any) => void;
  onEditApplication?: (application: any) => void;
}

export default function ApplicationsTable({ 
  type, 
  title = "All Applications",
  onViewApplication,
  onEditApplication
}: ApplicationsTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState(type || "all");
  const [currentPage, setCurrentPage] = useState(1);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const limit = 10;

  const { data: applicationsData, isLoading } = useQuery<{
    applications: any[];
    total: number;
  }>({
    queryKey: ["/api/applications", { 
      type: typeFilter !== "all" ? typeFilter : undefined,
      status: statusFilter !== "all" ? statusFilter : undefined,
      limit,
      offset: (currentPage - 1) * limit
    }],
  });

  const { data: currentUser } = useQuery<any>({
    queryKey: ["/api/auth/user"],
  });

  const downloadCertificateMutation = useMutation({
    mutationFn: async (application: any) => {
      // First, get the certificate for this application
      const certificatesResponse = await apiRequest("GET", `/api/certificates?applicationId=${application.id}`);
      if (!certificatesResponse.ok) {
        const errorData = await certificatesResponse.json();
        throw new Error(errorData.message || 'Failed to get certificates');
      }
      const certificates = await certificatesResponse.json();
      
      if (!certificates.length) {
        throw new Error('No certificate found for this application');
      }
      
      // Get the active certificate
      const activeCertificate = certificates.find(cert => cert.isActive);
      if (!activeCertificate) {
        throw new Error('No active certificate found');
      }
      
      // Now download using the certificate ID
      const response = await apiRequest("GET", `/api/certificates/${activeCertificate.id}/download`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to download certificate');
      }
      return { blob: await response.blob(), application };
    },
    onSuccess: ({ blob, application }) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `certificate-${application.applicationNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "Certificate downloaded successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to download certificate: " + error.message,
        variant: "destructive",
      });
    },
  });

  const getApplicationTypeLabel = (type: string) => {
    switch (type) {
      case "export_certificate":
        return "Export Certificate";
      case "import_permit":
        return "Import Permit";
      case "inspection":
        return "Inspection";
      case "re_export":
        return "Re-Export";
      default:
        return type;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      case "under_review":
        return "bg-accent/20 text-accent";
      case "pending_inspection":
        return "bg-blue-100 text-blue-800";
      case "submitted":
        return "bg-blue-100 text-blue-800";
      case "draft":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "under_review":
        return "Under Review";
      case "pending_inspection":
        return "Pending Inspection";
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "export_certificate":
        return "bg-primary/10 text-primary";
      case "import_permit":
        return "bg-secondary/10 text-secondary";
      case "inspection":
        return "bg-blue-100 text-blue-800";
      case "re_export":
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const handleViewApplication = (application: any) => {
    if (onViewApplication) {
      // Use custom handler if provided (for context-specific behavior)
      onViewApplication(application);
    } else {
      // Default behavior: navigate to applications page with application ID for viewing details
      setLocation(`/applications?id=${application.id}&view=true`);
    }
  };

  const handleEditApplication = (application: any) => {
    if (onEditApplication) {
      // Use custom handler if provided (for context-specific behavior)
      onEditApplication(application);
    } else {
      // Default behavior: navigate to appropriate page based on application type with edit context
      switch (application.type) {
        case 'export_certificate':
          setLocation(`/export-certificates?tab=new&id=${application.id}`);
          break;
        case 'import_permit':
          setLocation(`/import-permits?tab=new&id=${application.id}`);
          break;
        case 'inspection':
          setLocation(`/inspections?id=${application.id}`);
          break;
        default:
          setLocation(`/applications?id=${application.id}&edit=true`);
          break;
      }
    }
  };

  const applications = applicationsData?.applications || [];
  const total = applicationsData?.total || 0;
  const totalPages = Math.ceil(total / limit);

  // Filter applications based on search term
  const filteredApplications = applications.filter((app: any) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      app.applicationNumber?.toLowerCase().includes(searchLower) ||
      app.commodity?.name?.toLowerCase().includes(searchLower) ||
      app.applicant?.organizationName?.toLowerCase().includes(searchLower) ||
      app.applicant?.firstName?.toLowerCase().includes(searchLower) ||
      app.applicant?.lastName?.toLowerCase().includes(searchLower)
    );
  });

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{title}</CardTitle>
          <div className="flex items-center space-x-3">
            <div className="relative">
              <Input
                type="text"
                placeholder="Search applications..."
                className="pl-10 pr-4 w-64"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                data-testid="input-search-applications"
              />
              <i className="fas fa-search absolute left-3 top-3 text-muted-foreground text-sm"></i>
            </div>
            {!type && (
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-48" data-testid="select-type-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="export_certificate">Export Certificates</SelectItem>
                  <SelectItem value="import_permit">Import Permits</SelectItem>
                  <SelectItem value="inspection">Inspections</SelectItem>
                  <SelectItem value="re_export">Re-Export</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48" data-testid="select-status-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="under_review">Under Review</SelectItem>
                <SelectItem value="pending_inspection">Pending Inspection</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Application ID
                </TableHead>
                {!type && (
                  <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Type
                  </TableHead>
                )}
                <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Applicant
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Commodity
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Date
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    {!type && <TableCell><Skeleton className="h-6 w-32" /></TableCell>}
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-32" /></TableCell>
                  </TableRow>
                ))
              ) : filteredApplications.length > 0 ? (
                filteredApplications.map((application: any) => (
                  <TableRow 
                    key={application.id} 
                    className="hover:bg-muted/25 transition-colors"
                    data-testid={`row-application-${application.id}`}
                  >
                    <TableCell className="text-sm font-medium text-foreground">
                      {application.applicationNumber}
                    </TableCell>
                    {!type && (
                      <TableCell>
                        <Badge className={getTypeColor(application.type)}>
                          {getApplicationTypeLabel(application.type)}
                        </Badge>
                      </TableCell>
                    )}
                    <TableCell className="text-sm text-foreground">
                      {application.applicant?.organizationName ||
                       `${application.applicant?.firstName || ''} ${application.applicant?.lastName || ''}`.trim() ||
                       'Unknown Applicant'}
                    </TableCell>
                    <TableCell className="text-sm text-foreground">
                      {application.commodity?.name || 'Unknown Commodity'}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(application.status)}>
                        {getStatusLabel(application.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(application.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleViewApplication(application)}
                          data-testid={`button-view-${application.id}`}
                        >
                          View
                        </Button>
                        {(() => {
                          // Only show Edit button if user can actually edit the application
                          const canEdit = 
                            (currentUser?.role === 'customer' && application.applicantId === currentUser?.id && application.status === 'draft') ||
                            (currentUser?.role === 'nppo_official' || currentUser?.role === 'admin');
                          
                          return canEdit && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => handleEditApplication(application)}
                              data-testid={`button-edit-${application.id}`}
                            >
                              Edit
                            </Button>
                          );
                        })()}
                        {application.status === 'approved' && (
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => downloadCertificateMutation.mutate(application)}
                            disabled={downloadCertificateMutation.isPending}
                            data-testid={`button-download-${application.id}`}
                          >
                            Download
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={type ? 6 : 7} className="text-center py-8 text-muted-foreground">
                    {searchTerm ? 'No applications found matching your search' : 'No applications found'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {total > 0 && (
          <div className="px-6 py-4 border-t border-border">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {((currentPage - 1) * limit) + 1} to {Math.min(currentPage * limit, total)} of {total} results
              </p>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  data-testid="button-previous-page"
                >
                  Previous
                </Button>
                <div className="flex items-center space-x-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const page = i + 1;
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    );
                  })}
                  {totalPages > 5 && (
                    <>
                      <span className="px-2 text-muted-foreground">...</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(totalPages)}
                        data-testid={`button-page-${totalPages}`}
                      >
                        {totalPages}
                      </Button>
                    </>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  data-testid="button-next-page"
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
