import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import ApplicationsTable from "@/components/tables/applications-table";
import ApplicationDetail from "@/components/application-detail";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function Applications() {
  const [location, setLocation] = useLocation();
  const [viewContext, setViewContext] = useState<{
    applicationId?: string;
    mode?: 'view' | 'edit';
  }>({});

  // Get current user
  const { data: currentUser } = useQuery({
    queryKey: ["/api/auth/user"],
  });

  // Parse query parameters for view/edit context
  useEffect(() => {
    // Parse both current location and window.location for compatibility
    const currentLocation = location.includes('?') ? location : window.location.pathname + window.location.search;
    const urlParts = currentLocation.split('?');
    const queryString = urlParts.length > 1 ? urlParts[1] : '';
    const params = new URLSearchParams(queryString);
    
    const id = params.get('id');
    const view = params.get('view');
    const edit = params.get('edit');
    
    if (id && (view || edit)) {
      const newContext = {
        applicationId: id,
        mode: view ? 'view' as const : 'edit' as const
      };
      setViewContext(newContext);
    } else {
      setViewContext({});
    }
  }, [location]);

  const handleBackToList = () => {
    setLocation('/applications');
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
                <h1 className="text-2xl font-bold text-foreground">My Applications</h1>
                <p className="text-muted-foreground">
                  View and manage all your certification applications in one place.
                </p>
              </div>
            </div>

            {/* Application Detail View */}
            {viewContext.applicationId && viewContext.mode === 'view' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={handleBackToList}
                    data-testid="button-back-to-list"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back to Applications
                  </Button>
                </div>
                <ApplicationDetail 
                  applicationId={viewContext.applicationId!} 
                  currentUser={currentUser}
                />
              </div>
            ) : (
              <>
                {/* Edit Context Alert */}
                {viewContext.applicationId && viewContext.mode === 'edit' && (
                  <Alert className="mb-4">
                    <AlertDescription>
                      Editing application: {viewContext.applicationId}
                    </AlertDescription>
                  </Alert>
                )}

                {/* Applications Table */}
                <ApplicationsTable title="All Applications" />
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}