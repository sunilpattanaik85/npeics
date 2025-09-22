import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User } from "lucide-react";

interface UserData {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
}

const getRoleBadgeVariant = (role: string) => {
  switch (role) {
    case 'admin': return 'destructive';
    case 'nppo_official': return 'default';
    case 'agent': return 'secondary';
    case 'customer': return 'outline';
    default: return 'outline';
  }
};

const getRoleDisplayName = (role: string) => {
  switch (role) {
    case 'admin': return 'Administrator';
    case 'nppo_official': return 'NPPO Official';
    case 'agent': return 'Agent';
    case 'customer': return 'Customer';
    default: return role;
  }
};

export default function Users() {
  const { toast } = useToast();

  // Get current user to check if admin
  const { data: currentUser, isLoading: userLoading, error: userError } = useQuery<UserData>({
    queryKey: ["/api/auth/user"],
  });

  // Get all users
  const { data: users, isLoading: usersLoading, error: usersError } = useQuery<UserData[]>({
    queryKey: ["/api/users"],
    enabled: currentUser?.role === 'admin', // Only load if user is admin
  });

  // Update user role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return await apiRequest('PUT', `/api/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Success",
        description: "User role updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update user role",
        variant: "destructive",
      });
    },
  });

  const handleRoleChange = (userId: string, newRole: string) => {
    updateRoleMutation.mutate({ userId, role: newRole });
  };

  // Show loading state while user is being fetched
  if (userLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 overflow-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-foreground">User Management</h1>
                  <p className="text-muted-foreground">
                    Manage user accounts, roles, and permissions across the system.
                  </p>
                </div>
              </div>

              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-8 text-muted-foreground">
                    <User className="mx-auto h-12 w-12 mb-4 animate-pulse" />
                    <p>Loading user permissions...</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Show error state if user fetch failed
  if (userError) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 overflow-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-foreground">User Management</h1>
                  <p className="text-muted-foreground">
                    Manage user accounts, roles, and permissions across the system.
                  </p>
                </div>
              </div>

              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-8 text-destructive">
                    <User className="mx-auto h-12 w-12 mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Error Loading User</h3>
                    <p>Unable to verify your permissions. Please try again.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Check if user is admin (only after user is loaded)
  if (currentUser?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 overflow-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-foreground">User Management</h1>
                  <p className="text-muted-foreground">
                    Manage user accounts, roles, and permissions across the system.
                  </p>
                </div>
              </div>

              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-8 text-muted-foreground">
                    <User className="mx-auto h-12 w-12 mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Access Denied</h3>
                    <p>You need administrator privileges to access this section.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-foreground">User Management</h1>
                <p className="text-muted-foreground">
                  Manage user accounts, roles, and permissions across the system.
                </p>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>User Administration</CardTitle>
              </CardHeader>
              <CardContent>
                {usersLoading && (
                  <div className="text-center py-8 text-muted-foreground">
                    Loading users...
                  </div>
                )}

                {usersError && (
                  <div className="text-center py-8 text-destructive">
                    Error loading users: {(usersError as any).message}
                  </div>
                )}

                {users && users.length > 0 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {users.map((user) => (
                        <Card key={user.id} className="p-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <p className="font-semibold text-sm">
                                  {user.first_name} {user.last_name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {user.email}
                                </p>
                              </div>
                              <Badge 
                                variant={getRoleBadgeVariant(user.role)}
                                className="ml-2"
                              >
                                {getRoleDisplayName(user.role)}
                              </Badge>
                            </div>
                            
                            <div className="space-y-2">
                              <label className="text-xs font-medium text-muted-foreground">
                                Change Role:
                              </label>
                              <Select 
                                value={user.role} 
                                onValueChange={(newRole) => handleRoleChange(user.id, newRole)}
                                disabled={updateRoleMutation.isPending || user.id === currentUser?.id}
                                data-testid={`select-role-${user.id}`}
                              >
                                <SelectTrigger className="h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="customer" data-testid="role-customer">
                                    Customer
                                  </SelectItem>
                                  <SelectItem value="agent" data-testid="role-agent">
                                    Agent
                                  </SelectItem>
                                  <SelectItem value="nppo_official" data-testid="role-nppo-official">
                                    NPPO Official
                                  </SelectItem>
                                  <SelectItem value="admin" data-testid="role-admin">
                                    Administrator
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                              {user.id === currentUser?.id && (
                                <p className="text-xs text-muted-foreground">
                                  Cannot change your own role
                                </p>
                              )}
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                    
                    <div className="text-sm text-muted-foreground pt-4 border-t">
                      Total users: {users.length}
                    </div>
                  </div>
                )}

                {users && users.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No users found.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
