import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import StatsCard from "@/components/cards/stats-card";
import ApplicationCard from "@/components/cards/application-card";
import ExportCertificateForm from "@/components/forms/export-certificate-form";
import ApplicationsTable from "@/components/tables/applications-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

export default function Dashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [showNewApplicationDialog, setShowNewApplicationDialog] = useState(false);
  const { toast } = useToast();

  // Helper function to get status color and display name
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'approved':
        return { 
          label: 'Approved', 
          color: 'bg-green-500',
          testId: 'status-approved'
        };
      case 'under_review':
        return { 
          label: 'Under Review', 
          color: 'bg-accent',
          testId: 'status-under-review'
        };
      case 'pending_inspection':
        return { 
          label: 'Pending Inspection', 
          color: 'bg-blue-500',
          testId: 'status-pending-inspection'
        };
      case 'rejected':
        return { 
          label: 'Rejected', 
          color: 'bg-destructive',
          testId: 'status-rejected'
        };
      case 'submitted':
        return { 
          label: 'Submitted', 
          color: 'bg-blue-600',
          testId: 'status-submitted'
        };
      case 'draft':
        return { 
          label: 'Draft', 
          color: 'bg-gray-500',
          testId: 'status-draft'
        };
      default:
        return { 
          label: status.charAt(0).toUpperCase() + status.slice(1), 
          color: 'bg-gray-400',
          testId: `status-${status}`
        };
    }
  };

  const { data: stats, isLoading: statsLoading } = useQuery<{
    totalApplications: number;
    pendingReviews: number;
    certificatesIssued: number;
    revenue: number;
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: recentApplications, isLoading: applicationsLoading } = useQuery<any[]>({
    queryKey: ["/api/applications/recent"],
  });

  const { data: statusOverview, isLoading: statusLoading } = useQuery<{
    totalApplications: number;
    statusOverview: Array<{
      status: string;
      count: number;
      percentage: number;
    }>;
  }>({
    queryKey: ["/api/applications/status-overview"],
  });

  // Safe CSV escaping function to prevent formula injection
  const escapeCSVField = (field: any): string => {
    if (field === null || field === undefined) {
      return '""';
    }
    
    const stringField = String(field);
    
    // Detect formula injection even with leading whitespace (including Unicode spaces)
    const formulaDetectionRegex = /^[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]*[=+\-@]/u;
    let safeField = stringField;
    
    // Neutralize potential formula injection by prefixing dangerous formulas with apostrophe
    if (formulaDetectionRegex.test(stringField)) {
      safeField = "'" + stringField;
    }
    
    // Escape double quotes by doubling them and wrap all fields in quotes
    safeField = '"' + safeField.replace(/"/g, '""') + '"';
    
    return safeField;
  };

  // Create CSV row from array of fields
  const createCSVRow = (fields: any[]): string => {
    return fields.map(escapeCSVField).join(',');
  };

  // Export report functionality
  const exportReport = () => {
    // Check if data is still loading
    if (statsLoading || statusLoading || applicationsLoading) {
      toast({
        title: "Export Not Ready",
        description: "Dashboard data is still loading. Please wait a moment and try again.",
        variant: "destructive",
      });
      return;
    }

    try {
      const currentDate = new Date().toISOString().split('T')[0];
      
      // Prepare CSV data with proper escaping
      const csvRows = [];
      
      // Header with UTF-8 BOM for Excel compatibility
      csvRows.push('\ufeff' + escapeCSVField(`NPEICS Dashboard Report - Generated on ${new Date().toLocaleDateString()}`));
      csvRows.push('');
      
      // Summary Statistics
      csvRows.push(escapeCSVField('SUMMARY STATISTICS'));
      csvRows.push(createCSVRow(['Metric', 'Value']));
      csvRows.push(createCSVRow(['Total Applications', stats?.totalApplications ?? 'N/A']));
      csvRows.push(createCSVRow(['Pending Reviews', stats?.pendingReviews ?? 'N/A']));
      csvRows.push(createCSVRow(['Certificates Issued', stats?.certificatesIssued ?? 'N/A']));
      csvRows.push(createCSVRow(['Revenue', stats?.revenue ? `$${stats.revenue.toLocaleString()}` : 'N/A']));
      csvRows.push('');
      
      // Application Status Breakdown
      csvRows.push(escapeCSVField('APPLICATION STATUS BREAKDOWN'));
      csvRows.push(createCSVRow(['Status', 'Count', 'Percentage']));
      if (statusOverview?.statusOverview && statusOverview.statusOverview.length > 0) {
        statusOverview.statusOverview
          .filter(status => status.count > 0)
          .forEach(status => {
            const display = getStatusDisplay(status.status);
            csvRows.push(createCSVRow([display.label, status.count, `${status.percentage}%`]));
          });
      } else {
        csvRows.push(createCSVRow(['No status data available', '', '']));
      }
      csvRows.push('');
      
      // Recent Applications
      csvRows.push(escapeCSVField('RECENT APPLICATIONS'));
      csvRows.push(createCSVRow(['Application ID', 'Type', 'Status', 'Date Created', 'Applicant']));
      if (recentApplications && recentApplications.length > 0) {
        recentApplications.forEach((app: any) => {
          const display = getStatusDisplay(app.status);
          const dateCreated = app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'N/A';
          const applicantName = app.applicantName || 'N/A';
          const appType = app.type || 'Export Certificate';
          
          csvRows.push(createCSVRow([app.id, appType, display.label, dateCreated, applicantName]));
        });
      } else {
        csvRows.push(createCSVRow(['No recent applications available', '', '', '', '']));
      }
      
      // Create and download CSV
      const csvContent = csvRows.join('\r\n'); // Use CRLF for proper CSV format
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `NPEICS-Dashboard-Report-${currentDate}.csv`;
      link.style.display = 'none';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      URL.revokeObjectURL(url);
      
      toast({
        title: "Report Exported",
        description: `Dashboard report has been downloaded as NPEICS-Dashboard-Report-${currentDate}.csv`,
      });
      
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: "There was an error exporting the dashboard report. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
                <p className="text-muted-foreground">
                  Welcome back, {user?.firstName || user?.email}. Here's what's happening with your certifications.
                </p>
              </div>
              <div className="flex space-x-3">
                <Button 
                  onClick={() => setShowNewApplicationDialog(true)}
                  data-testid="button-new-application"
                >
                  <i className="fas fa-plus mr-2"></i>New Application
                </Button>
                <Button 
                  variant="secondary" 
                  onClick={exportReport}
                  data-testid="button-export-report"
                >
                  <i className="fas fa-download mr-2"></i>Export Report
                </Button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <StatsCard
                title="Total Applications"
                value={stats?.totalApplications || 0}
                change="+12%"
                changeLabel="from last month"
                icon="fas fa-file-alt"
                iconColor="primary"
                isLoading={statsLoading}
                data-testid="card-total-applications"
              />
              <StatsCard
                title="Pending Reviews"
                value={stats?.pendingReviews || 0}
                change="+5"
                changeLabel="new today"
                icon="fas fa-clock"
                iconColor="accent"
                changeColor="red"
                isLoading={statsLoading}
                data-testid="card-pending-reviews"
              />
              <StatsCard
                title="Certificates Issued"
                value={stats?.certificatesIssued || 0}
                change="+18%"
                changeLabel="completion rate"
                icon="fas fa-check-circle"
                iconColor="green"
                isLoading={statsLoading}
                data-testid="card-certificates-issued"
              />
              <StatsCard
                title="Revenue"
                value={`$${(stats?.revenue || 0).toLocaleString()}`}
                change="+8%"
                changeLabel="from last month"
                icon="fas fa-dollar-sign"
                iconColor="secondary"
                isLoading={statsLoading}
                data-testid="card-revenue"
              />
            </div>

            {/* Recent Applications and Status Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Recent Applications</CardTitle>
                    <Button variant="ghost" size="sm" data-testid="button-view-all-applications">
                      View All
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {applicationsLoading ? (
                    <div className="space-y-4">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="animate-pulse">
                          <div className="h-16 bg-muted rounded-lg"></div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {recentApplications?.map((app: any) => (
                        <ApplicationCard
                          key={app.id}
                          application={app}
                          data-testid={`card-application-${app.id}`}
                        />
                      )) || (
                        <div className="text-center py-8 text-muted-foreground">
                          No recent applications found
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Application Status Overview */}
              <Card>
                <CardHeader>
                  <CardTitle>Application Status Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  {statusLoading ? (
                    <div className="space-y-4">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="animate-pulse">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-3">
                              <div className="w-4 h-4 bg-muted rounded-full"></div>
                              <div className="h-4 w-24 bg-muted rounded"></div>
                            </div>
                            <div className="h-4 w-12 bg-muted rounded"></div>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2"></div>
                        </div>
                      ))}
                    </div>
                  ) : statusOverview && statusOverview.statusOverview.length > 0 ? (
                    <div className="space-y-4">
                      {statusOverview.statusOverview
                        .filter(status => status.count > 0) // Only show statuses with applications
                        .map((status) => {
                          const display = getStatusDisplay(status.status);
                          return (
                            <div key={status.status}>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                  <div className={`w-4 h-4 ${display.color} rounded-full`}></div>
                                  <span className="text-foreground">{display.label}</span>
                                  <span className="text-muted-foreground text-sm">({status.count})</span>
                                </div>
                                <span 
                                  className="font-semibold text-foreground"
                                  data-testid={`percentage-${display.testId}`}
                                >
                                  {status.percentage}%
                                </span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2">
                                <div 
                                  className={`${display.color} h-2 rounded-full transition-all duration-300`} 
                                  style={{ width: `${status.percentage}%` }}
                                ></div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      No application data available
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Export Certificate Form */}
            <ExportCertificateForm />

            {/* Applications Table */}
            <ApplicationsTable />
          </div>
        </main>
      </div>

      {/* New Application Type Selection Dialog */}
      <Dialog open={showNewApplicationDialog} onOpenChange={setShowNewApplicationDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Application</DialogTitle>
            <DialogDescription>
              Select the type of certification application you want to create.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-4">
            <Button 
              variant="outline"
              className="justify-start h-auto p-4"
              onClick={() => {
                setShowNewApplicationDialog(false);
                setLocation('/export-certificates');
              }}
              data-testid="button-new-export-certificate"
            >
              <div className="flex items-center gap-3">
                <i className="fas fa-file-export text-primary"></i>
                <div className="text-left">
                  <div className="font-semibold">Export Certificate</div>
                  <div className="text-sm text-muted-foreground">Phytosanitary certificate for exports</div>
                </div>
              </div>
            </Button>
            <Button 
              variant="outline"
              className="justify-start h-auto p-4"
              onClick={() => {
                setShowNewApplicationDialog(false);
                setLocation('/import-permits');
              }}
              data-testid="button-new-import-permit"
            >
              <div className="flex items-center gap-3">
                <i className="fas fa-file-import text-secondary"></i>
                <div className="text-left">
                  <div className="font-semibold">Import Permit</div>
                  <div className="text-sm text-muted-foreground">Permit for importing plants/products</div>
                </div>
              </div>
            </Button>
            <Button 
              variant="outline"
              className="justify-start h-auto p-4"
              onClick={() => {
                setShowNewApplicationDialog(false);
                setLocation('/inspections');
              }}
              data-testid="button-new-inspection"
            >
              <div className="flex items-center gap-3">
                <i className="fas fa-search text-blue-600"></i>
                <div className="text-left">
                  <div className="font-semibold">Inspection Request</div>
                  <div className="text-sm text-muted-foreground">Request facility or product inspection</div>
                </div>
              </div>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
