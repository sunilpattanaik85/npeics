import { useQuery } from "@tanstack/react-query";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import InspectionForm from "@/components/forms/inspection-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Inspections() {
  // Fetch all inspections and filter client-side
  const { data: allInspections, isLoading } = useQuery<{
    inspections: any[];
    total: number;
  }>({
    queryKey: ["/api/inspections"],
  });

  // Filter inspections based on status
  const scheduledInspections = {
    inspections: allInspections?.inspections?.filter(inspection => 
      ['scheduled', 'in_progress', 'cancelled'].includes(inspection.status)
    ) || [],
    total: allInspections?.inspections?.filter(inspection => 
      ['scheduled', 'in_progress', 'cancelled'].includes(inspection.status)
    ).length || 0
  };

  const completedInspections = {
    inspections: allInspections?.inspections?.filter(inspection => 
      inspection.status === 'completed'
    ) || [],
    total: allInspections?.inspections?.filter(inspection => 
      inspection.status === 'completed'
    ).length || 0
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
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
                <h1 className="text-2xl font-bold text-foreground">Inspections</h1>
                <p className="text-muted-foreground">
                  Schedule and manage facility and consignment inspections.
                </p>
              </div>
              <Button data-testid="button-new-inspection">
                <i className="fas fa-plus mr-2"></i>
                Schedule Inspection
              </Button>
            </div>

            <Tabs defaultValue="scheduled" className="space-y-6">
              <TabsList>
                <TabsTrigger value="scheduled" data-testid="tab-scheduled">Scheduled</TabsTrigger>
                <TabsTrigger value="completed" data-testid="tab-completed">Completed</TabsTrigger>
                <TabsTrigger value="new" data-testid="tab-new">New Inspection</TabsTrigger>
              </TabsList>

              <TabsContent value="scheduled">
                <Card>
                  <CardHeader>
                    <CardTitle>Scheduled Inspections</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <div className="animate-pulse space-y-4">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div key={i} className="h-16 bg-muted rounded"></div>
                        ))}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Inspection ID</TableHead>
                            <TableHead>Application</TableHead>
                            <TableHead>Location</TableHead>
                            <TableHead>Scheduled Date</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {scheduledInspections?.inspections?.length > 0 ? (
                            scheduledInspections.inspections.map((inspection: any) => (
                              <TableRow key={inspection.id} data-testid={`row-inspection-${inspection.id}`}>
                                <TableCell className="font-medium">{inspection.id.slice(0, 8)}</TableCell>
                                <TableCell>{inspection.applicationId?.slice(0, 8)}</TableCell>
                                <TableCell>{inspection.location}</TableCell>
                                <TableCell>
                                  {new Date(inspection.scheduledDate).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                  <Badge className={getStatusColor(inspection.status)}>
                                    {inspection.status.replace('_', ' ')}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex space-x-2">
                                    <Button variant="ghost" size="sm" data-testid={`button-view-${inspection.id}`}>
                                      View
                                    </Button>
                                    <Button variant="ghost" size="sm" data-testid={`button-edit-${inspection.id}`}>
                                      Edit
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                No scheduled inspections found
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="completed">
                <Card>
                  <CardHeader>
                    <CardTitle>Completed Inspections</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <div className="animate-pulse space-y-4">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div key={i} className="h-16 bg-muted rounded"></div>
                        ))}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Inspection ID</TableHead>
                            <TableHead>Application</TableHead>
                            <TableHead>Location</TableHead>
                            <TableHead>Completed Date</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {completedInspections?.inspections?.length > 0 ? (
                            completedInspections.inspections.map((inspection: any) => (
                              <TableRow key={inspection.id} data-testid={`row-inspection-${inspection.id}`}>
                                <TableCell className="font-medium">{inspection.id.slice(0, 8)}</TableCell>
                                <TableCell>{inspection.applicationId?.slice(0, 8)}</TableCell>
                                <TableCell>{inspection.location}</TableCell>
                                <TableCell>
                                  {inspection.actualDate 
                                    ? new Date(inspection.actualDate).toLocaleDateString()
                                    : new Date(inspection.scheduledDate).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                  <Badge className={getStatusColor(inspection.status)}>
                                    {inspection.status.replace('_', ' ')}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex space-x-2">
                                    <Button variant="ghost" size="sm" data-testid={`button-view-${inspection.id}`}>
                                      View
                                    </Button>
                                    <Button variant="ghost" size="sm" data-testid={`button-edit-${inspection.id}`}>
                                      Edit
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                No completed inspections found
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="new">
                <Card>
                  <CardHeader>
                    <CardTitle>Schedule New Inspection</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <InspectionForm />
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
