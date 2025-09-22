import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import ApplicationsTable from "@/components/tables/applications-table";
import ExportCertificateForm from "@/components/forms/export-certificate-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ExportCertificates() {
  const [activeTab, setActiveTab] = useState("applications");
  const [editApplicationId, setEditApplicationId] = useState<string | null>(null);
  const [location] = useLocation();

  // Parse query parameters to set initial tab and edit context
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const id = params.get('id');
    
    if (tab === 'new') {
      setActiveTab('new');
      setEditApplicationId(id); // Set the application ID if editing
    }
  }, [location]);

  const { data: applications, isLoading } = useQuery({
    queryKey: ["/api/applications", { type: "export_certificate" }],
  });

  const handleViewApplication = (application: any) => {
    // For now, redirect to the main applications page for viewing
    // TODO: Implement in-page viewing modal or details panel
    const params = new URLSearchParams();
    params.set('id', application.id);
    params.set('view', 'true');
    window.location.href = `/applications?${params.toString()}`;
  };

  const handleEditApplication = (application: any) => {
    // Stay within the Export Certificates page and switch to edit mode
    setActiveTab('new');
    setEditApplicationId(application.id);
    
    // Update URL to reflect edit state
    const params = new URLSearchParams();
    params.set('tab', 'new');
    params.set('id', application.id);
    window.history.pushState({}, '', `/export-certificates?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-foreground">Export Certificates</h1>
                <p className="text-muted-foreground">
                  Manage phytosanitary export certificate applications and approvals.
                </p>
              </div>
              <Button 
                onClick={() => setActiveTab('new')}
                data-testid="button-new-export-certificate"
              >
                <i className="fas fa-plus mr-2"></i>
                New Export Certificate
              </Button>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              <TabsList>
                <TabsTrigger value="applications" data-testid="tab-applications">Applications</TabsTrigger>
                <TabsTrigger value="new" data-testid="tab-new">New Application</TabsTrigger>
              </TabsList>

              <TabsContent value="applications">
                <ApplicationsTable 
                  type="export_certificate"
                  title="Export Certificate Applications"
                  onViewApplication={handleViewApplication}
                  onEditApplication={handleEditApplication}
                />
              </TabsContent>

              <TabsContent value="new">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {editApplicationId ? 'Edit Export Certificate Application' : 'New Export Certificate Application'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ExportCertificateForm applicationId={editApplicationId} />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </div>
  );
}
