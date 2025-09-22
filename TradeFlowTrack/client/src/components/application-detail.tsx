import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { FileText, CheckCircle, XCircle, Clock } from "lucide-react";

interface ApplicationDetailProps {
  applicationId: string;
  currentUser: any;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'draft':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100';
    case 'submitted':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100';
    case 'under_review':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-800 dark:text-yellow-100';
    case 'pending_inspection':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-800 dark:text-orange-100';
    case 'approved':
      return 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100';
    case 'rejected':
      return 'bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100';
    case 'expired':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100';
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'draft': return 'Draft';
    case 'submitted': return 'Submitted';
    case 'under_review': return 'Under Review';
    case 'pending_inspection': return 'Pending Inspection';
    case 'approved': return 'Approved';
    case 'rejected': return 'Rejected';
    case 'expired': return 'Expired';
    default: return status;
  }
};

const getApplicationTypeLabel = (type: string) => {
  switch (type) {
    case 'export_certificate': return 'Export Certificate';
    case 'import_permit': return 'Import Permit';
    case 'inspection': return 'Inspection';
    case 're_export': return 'Re-Export';
    case 'transit': return 'Transit';
    case 'pra_request': return 'PRA Request';
    default: return type;
  }
};

export default function ApplicationDetail({ applicationId, currentUser }: ApplicationDetailProps) {
  const [rejectionReason, setRejectionReason] = useState("");
  const { toast } = useToast();

  const { data: application, isLoading } = useQuery({
    queryKey: ["/api/applications", applicationId],
    queryFn: () => apiRequest("GET", `/api/applications/${applicationId}`).then(res => res.json()),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ status, rejectionReason }: { status: string; rejectionReason?: string }) => {
      const response = await apiRequest("POST", `/api/applications/${applicationId}/review`, {
        status,
        rejectionReason,
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Success",
        description: `Application ${variables.status}`,
      });
      
      // Invalidate and refetch relevant queries
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications", applicationId] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to review application: " + error.message,
        variant: "destructive",
      });
    },
  });

  const generateCertificateMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/certificates", {
        applicationId,
        type: application?.type === 'export_certificate' ? 'phytosanitary_certificate' : 'import_permit',
        expiryDays: 365,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Certificate generated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to generate certificate: " + error.message,
        variant: "destructive",
      });
    },
  });

  const downloadCertificateMutation = useMutation({
    mutationFn: async () => {
      // First, get the certificate for this application
      const certificatesResponse = await apiRequest("GET", `/api/certificates?applicationId=${applicationId}`);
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
      return response.blob();
    },
    onSuccess: (blob) => {
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `certificate-${application?.applicationNumber}.pdf`;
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

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-1/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!application) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground">Application not found</p>
        </CardContent>
      </Card>
    );
  }

  const canReview = (currentUser?.role === 'nppo_official' || currentUser?.role === 'admin') && 
                    ['submitted', 'under_review', 'pending_inspection'].includes(application.status);

  return (
    <div className="space-y-6">
      {/* Application Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">{application.applicationNumber}</CardTitle>
              <p className="text-muted-foreground">
                {getApplicationTypeLabel(application.type)} Application
              </p>
            </div>
            <Badge className={getStatusColor(application.status)}>
              {getStatusLabel(application.status)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium">Applicant</Label>
              <p className="text-sm">
                {application.applicant?.organizationName || 
                 `${application.applicant?.firstName || ''} ${application.applicant?.lastName || ''}`.trim() ||
                 'Unknown Applicant'}
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium">Commodity</Label>
              <p className="text-sm">{application.commodity?.name || 'Unknown Commodity'}</p>
            </div>
            <div>
              <Label className="text-sm font-medium">Quantity</Label>
              <p className="text-sm">{application.quantity} {application.unit}</p>
            </div>
            <div>
              <Label className="text-sm font-medium">Submitted Date</Label>
              <p className="text-sm">
                {application.submittedAt 
                  ? new Date(application.submittedAt).toLocaleDateString()
                  : 'Not submitted'
                }
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Application Details */}
      <Card>
        <CardHeader>
          <CardTitle>Application Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {application.originCountry && (
            <div>
              <Label className="text-sm font-medium">Origin Country</Label>
              <p className="text-sm">{application.originCountry}</p>
            </div>
          )}
          {application.destinationCountry && (
            <div>
              <Label className="text-sm font-medium">Destination Country</Label>
              <p className="text-sm">{application.destinationCountry}</p>
            </div>
          )}
          {application.consigneeName && (
            <div>
              <Label className="text-sm font-medium">Consignee</Label>
              <p className="text-sm">{application.consigneeName}</p>
              {application.consigneeAddress && (
                <p className="text-sm text-muted-foreground">{application.consigneeAddress}</p>
              )}
            </div>
          )}
          {application.specialRequirements && (
            <div>
              <Label className="text-sm font-medium">Special Requirements</Label>
              <p className="text-sm">{application.specialRequirements}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review Section for NPPO Officials */}
      {canReview && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Application Review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => reviewMutation.mutate({ status: 'approved' })}
                  disabled={reviewMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                  data-testid="button-approve"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Approve
                </Button>
                <Button
                  onClick={() => reviewMutation.mutate({ status: 'pending_inspection' })}
                  disabled={reviewMutation.isPending}
                  variant="outline"
                  data-testid="button-pending-inspection"
                >
                  <Clock className="h-4 w-4 mr-2" />
                  Require Inspection
                </Button>
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <Label htmlFor="rejection-reason">Rejection Reason (Optional)</Label>
                <Textarea
                  id="rejection-reason"
                  placeholder="Enter reason for rejection..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  data-testid="textarea-rejection-reason"
                />
                <Button
                  onClick={() => reviewMutation.mutate({ 
                    status: 'rejected', 
                    rejectionReason: rejectionReason || 'No reason provided' 
                  })}
                  disabled={reviewMutation.isPending}
                  variant="destructive"
                  data-testid="button-reject"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Reject
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Certificate Generation for Approved Applications */}
      {application.status === 'approved' && (currentUser?.role === 'nppo_official' || currentUser?.role === 'admin') && (
        <Card>
          <CardHeader>
            <CardTitle>Certificate Management</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Button
                onClick={() => generateCertificateMutation.mutate()}
                disabled={generateCertificateMutation.isPending}
                data-testid="button-generate-certificate"
              >
                Generate PDF Certificate
              </Button>
              <Button
                onClick={() => downloadCertificateMutation.mutate()}
                disabled={downloadCertificateMutation.isPending}
                variant="outline"
                data-testid="button-download-certificate"
              >
                Download Certificate
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rejection Reason Display */}
      {application.status === 'rejected' && application.rejectionReason && (
        <Card>
          <CardHeader>
            <CardTitle className="text-red-600">Application Rejected</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{application.rejectionReason}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}