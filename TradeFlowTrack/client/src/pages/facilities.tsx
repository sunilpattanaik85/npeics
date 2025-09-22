import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import FacilityForm from "@/components/forms/facility-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Facilities() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const { data: facilities, isLoading } = useQuery<any[]>({
    queryKey: ["/api/facilities"],
  });

  const handleSuccess = () => {
    setIsDialogOpen(false);
  };

  const handleCancel = () => {
    setIsDialogOpen(false);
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
                <h1 className="text-2xl font-bold text-foreground">Facilities</h1>
                <p className="text-muted-foreground">
                  Manage registered facilities, farms, warehouses, and processing plants.
                </p>
              </div>
              <Button 
                data-testid="button-new-facility"
                onClick={() => setIsDialogOpen(true)}
              >
                <i className="fas fa-plus mr-2"></i>
                Register Facility
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Registered Facilities</CardTitle>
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
                        <TableHead>Facility Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Registration Number</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {facilities?.length > 0 ? (
                        facilities.map((facility: any) => (
                          <TableRow key={facility.id} data-testid={`row-facility-${facility.id}`}>
                            <TableCell className="font-medium">{facility.name}</TableCell>
                            <TableCell>{facility.type}</TableCell>
                            <TableCell>{facility.address}</TableCell>
                            <TableCell>{facility.registrationNumber || 'N/A'}</TableCell>
                            <TableCell>
                              <Badge className={facility.isApproved ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                                {facility.isApproved ? 'Approved' : 'Pending'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex space-x-2">
                                <Button variant="ghost" size="sm" data-testid={`button-view-${facility.id}`}>
                                  View
                                </Button>
                                <Button variant="ghost" size="sm" data-testid={`button-edit-${facility.id}`}>
                                  Edit
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                            No facilities registered yet
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Register New Facility</DialogTitle>
          </DialogHeader>
          <FacilityForm onSuccess={handleSuccess} onCancel={handleCancel} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
